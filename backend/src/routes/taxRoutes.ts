import { Router } from "express";
import type { PrismaClient } from "@prisma/client";
import type { AuthedRequest } from "../auth";
import {
  belkaCsv,
  listBelkaCategories,
  parseBelkaCategoryIdsBody,
  setBelkaCategories,
} from "../domain/belka";
import { createCachedGetMid } from "../domain/fx";
import { getMidOnOrBefore } from "../domain/fxRates";
import { pit38Csv } from "../domain/pit38";
import {
  parsePreSellBody,
  simulatePreSell,
} from "../domain/preSellSimulator";
import {
  assertLumpSumTaxYearForOrigin,
  parseCarryforwardCreate,
  parseCarryforwardPatch,
} from "../domain/taxLossCarryforward";
import {
  listTaxChecklist,
  parseChecklistDoneBody,
  setTaxChecklistItem,
} from "../domain/taxChecklist";
import { cryptoPitCsv } from "../domain/cryptoPit";
import { buildRentalSection, rentalCsv } from "../domain/rental";
import { pitZgCsv } from "../domain/pitZg";
import { buildTaxOverview } from "../domain/taxOverview";
import {
  createWrapperEvent,
  deleteWrapperEvent,
  listWrapperEvents,
} from "../domain/taxWrapperEvents";
import {
  freezeCryptoPitSnapshot,
  freezePit38Snapshot,
  freezePitZgSnapshot,
  resolveCryptoPitSection,
  resolvePit38Report,
  resolvePitZgSection,
} from "../domain/taxSnapshot";
import { badRequest, conflict } from "../lib/errors";
import { handleRouteError, notFound, parseIdParam } from "./httpSupport";

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2002"
  );
}

function carryforwardPayload(row: {
  id: number;
  userId: number;
  originYear: number;
  originalAmountPln: { toString(): string } | number;
  remainingAmountPln: { toString(): string } | number;
  lumpSumTaxYear: number | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: row.id,
    userId: row.userId,
    originYear: row.originYear,
    originalAmountPln: Number(row.originalAmountPln),
    remainingAmountPln: Number(row.remainingAmountPln),
    lumpSumTaxYear: row.lumpSumTaxYear,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export type TaxDeps = {
  prisma: PrismaClient;
  requireAuth: (req: AuthedRequest, res: any, next: any) => void;
  uid: (req: AuthedRequest) => number;
};

function parseTaxYear(raw: string): number {
  const year = Number(raw);
  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    throw badRequest("year must be a calendar year between 2000 and 2100");
  }
  return year;
}

function parseMode(raw: unknown): "live" | "frozen" {
  if (raw === undefined || raw === null || raw === "" || raw === "live") {
    return "live";
  }
  if (raw === "frozen") return "frozen";
  throw badRequest("mode must be live or frozen");
}

export function createTaxRouter(deps: TaxDeps): Router {
  const router = Router();
  const { prisma, requireAuth, uid } = deps;

  const makeRequestGetMid = () =>
    createCachedGetMid((currency: "EUR" | "USD", asOf: Date) =>
      getMidOnOrBefore(prisma, currency, asOf),
    );

  router.get(
    "/api/tax/loss-carryforwards",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const rows = await prisma.taxLossCarryforward.findMany({
          where: { userId: uid(req) },
          orderBy: [{ originYear: "asc" }, { id: "asc" }],
        });
        res.json(rows.map(carryforwardPayload));
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to list loss carryforwards");
      }
    },
  );

  router.post(
    "/api/tax/loss-carryforwards",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const input = parseCarryforwardCreate(req.body ?? {});
        const row = await prisma.taxLossCarryforward.create({
          data: {
            userId: uid(req),
            originYear: input.originYear,
            originalAmountPln: input.originalAmountPln,
            remainingAmountPln: input.remainingAmountPln,
            lumpSumTaxYear: input.lumpSumTaxYear,
            notes: input.notes,
          },
        });
        res.status(201).json(carryforwardPayload(row));
      } catch (e: unknown) {
        if (isUniqueConstraintError(e)) {
          handleRouteError(
            res,
            conflict("A carryforward for this originYear already exists"),
            "Create carryforward failed",
          );
          return;
        }
        handleRouteError(res, e, "Failed to create loss carryforward");
      }
    },
  );

  router.patch(
    "/api/tax/loss-carryforwards/:id",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const id = parseIdParam(req.params.id);
        const existing = await prisma.taxLossCarryforward.findFirst({
          where: { id, userId: uid(req) },
        });
        if (!existing) throw notFound("Loss carryforward not found");
        const patch = parseCarryforwardPatch(req.body ?? {});
        const original =
          patch.originalAmountPln ?? existing.originalAmountPln;
        const remaining =
          patch.remainingAmountPln ?? existing.remainingAmountPln;
        if (
          Number(remaining) > Number(original)
        ) {
          throw badRequest("remainingAmountPln cannot exceed originalAmountPln");
        }
        if (patch.lumpSumTaxYear !== undefined) {
          assertLumpSumTaxYearForOrigin(
            patch.lumpSumTaxYear,
            existing.originYear,
          );
        }
        const row = await prisma.taxLossCarryforward.update({
          where: { id },
          data: {
            ...(patch.originalAmountPln !== undefined
              ? { originalAmountPln: patch.originalAmountPln }
              : {}),
            ...(patch.remainingAmountPln !== undefined
              ? { remainingAmountPln: patch.remainingAmountPln }
              : {}),
            ...(patch.lumpSumTaxYear !== undefined
              ? { lumpSumTaxYear: patch.lumpSumTaxYear }
              : {}),
            ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
          },
        });
        res.json(carryforwardPayload(row));
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to update loss carryforward");
      }
    },
  );

  router.delete(
    "/api/tax/loss-carryforwards/:id",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const id = parseIdParam(req.params.id);
        const existing = await prisma.taxLossCarryforward.findFirst({
          where: { id, userId: uid(req) },
        });
        if (!existing) throw notFound("Loss carryforward not found");
        await prisma.taxLossCarryforward.delete({ where: { id } });
        res.status(204).send();
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to delete loss carryforward");
      }
    },
  );

  router.post(
    "/api/tax/pre-sell-simulator",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const getMid = makeRequestGetMid();
        const body = parsePreSellBody(req.body ?? {});
        const result = await simulatePreSell({
          db: prisma,
          userId: uid(req),
          body,
          getMid,
        });
        res.json(result);
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to simulate pre-sell");
      }
    },
  );

  router.get(
    "/api/tax/belka-categories",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const items = await listBelkaCategories(prisma, uid(req));
        res.json(items);
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to list Belka categories");
      }
    },
  );

  router.put(
    "/api/tax/belka-categories",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const categoryIds = parseBelkaCategoryIdsBody(req.body ?? {});
        await setBelkaCategories(prisma, uid(req), categoryIds);
        const items = await listBelkaCategories(prisma, uid(req));
        res.json(items);
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to update Belka categories");
      }
    },
  );

  router.get(
    "/api/tax/:year/checklist",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const taxYear = parseTaxYear(String(req.params.year));
        const items = await listTaxChecklist(prisma, uid(req), taxYear);
        res.json({ taxYear, items });
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to load tax checklist");
      }
    },
  );

  router.patch(
    "/api/tax/:year/checklist/:itemKey",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const taxYear = parseTaxYear(String(req.params.year));
        const itemKey = String(req.params.itemKey ?? "");
        const done = parseChecklistDoneBody(
          (req.body ?? {}) as Record<string, unknown>,
        );
        const item = await setTaxChecklistItem({
          db: prisma,
          userId: uid(req),
          taxYear,
          itemKey,
          done,
        });
        res.json(item);
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to update tax checklist item");
      }
    },
  );

  router.get(
    "/api/tax/wrapper-events",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const rows = await listWrapperEvents(prisma, uid(req));
        res.json(rows);
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to list wrapper events");
      }
    },
  );

  router.post(
    "/api/tax/wrapper-events",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const row = await createWrapperEvent(prisma, uid(req), req.body);
        res.status(201).json(row);
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to create wrapper event");
      }
    },
  );

  router.delete(
    "/api/tax/wrapper-events/:id",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const id = parseIdParam(req.params.id);
        await deleteWrapperEvent(prisma, uid(req), id);
        res.status(204).send();
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to delete wrapper event");
      }
    },
  );

  router.get(
    "/api/tax/:year/overview",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const getMid = makeRequestGetMid();
        const taxYear = parseTaxYear(String(req.params.year));
        const mode = parseMode(req.query.mode);
        const overview = await buildTaxOverview({
          db: prisma,
          userId: uid(req),
          taxYear,
          getMid,
          mode,
        });
        res.json(overview);
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to load tax overview");
      }
    },
  );

  router.get(
    "/api/tax/:year/pit38",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const getMid = makeRequestGetMid();
        const taxYear = parseTaxYear(String(req.params.year));
        const mode = parseMode(req.query.mode);
        const report = await resolvePit38Report({
          db: prisma,
          userId: uid(req),
          taxYear,
          getMid,
          mode,
        });
        res.json(report);
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to load PIT-38 report");
      }
    },
  );

  router.post(
    "/api/tax/:year/pit38/freeze",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const getMid = makeRequestGetMid();
        const taxYear = parseTaxYear(String(req.params.year));
        const { report } = await freezePit38Snapshot({
          db: prisma,
          userId: uid(req),
          taxYear,
          getMid,
        });
        res.status(201).json(report);
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to freeze PIT-38 snapshot");
      }
    },
  );

  router.get(
    "/api/tax/:year/pit38.csv",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const getMid = makeRequestGetMid();
        const taxYear = parseTaxYear(String(req.params.year));
        const mode = parseMode(req.query.mode);
        const report = await resolvePit38Report({
          db: prisma,
          userId: uid(req),
          taxYear,
          getMid,
          mode,
        });
        const csv = pit38Csv(report);
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="pit38-${taxYear}.csv"`,
        );
        res.send(csv);
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to export PIT-38 CSV");
      }
    },
  );

  router.get(
    "/api/tax/:year/belka.csv",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const getMid = makeRequestGetMid();
        const taxYear = parseTaxYear(String(req.params.year));
        const mode = parseMode(req.query.mode);
        const report = await resolvePit38Report({
          db: prisma,
          userId: uid(req),
          taxYear,
          getMid,
          mode,
        });
        const csv = belkaCsv(report.belka, report.rulesetVersion);
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="belka-${taxYear}.csv"`,
        );
        res.send(csv);
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to export Belka CSV");
      }
    },
  );

  router.get(
    "/api/tax/:year/pit-zg",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const getMid = makeRequestGetMid();
        const taxYear = parseTaxYear(String(req.params.year));
        const mode = parseMode(req.query.mode);
        const section = await resolvePitZgSection({
          db: prisma,
          userId: uid(req),
          taxYear,
          getMid,
          mode,
        });
        res.json(section);
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to load PIT/ZG");
      }
    },
  );

  router.post(
    "/api/tax/:year/pit-zg/freeze",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const getMid = makeRequestGetMid();
        const taxYear = parseTaxYear(String(req.params.year));
        const { section } = await freezePitZgSnapshot({
          db: prisma,
          userId: uid(req),
          taxYear,
          getMid,
        });
        res.status(201).json(section);
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to freeze PIT/ZG snapshot");
      }
    },
  );

  router.get(
    "/api/tax/:year/pit-zg.csv",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const getMid = makeRequestGetMid();
        const taxYear = parseTaxYear(String(req.params.year));
        const mode = parseMode(req.query.mode);
        const section = await resolvePitZgSection({
          db: prisma,
          userId: uid(req),
          taxYear,
          getMid,
          mode,
        });
        const csv = pitZgCsv(section);
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="pit-zg-${taxYear}.csv"`,
        );
        res.send(csv);
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to export PIT/ZG CSV");
      }
    },
  );

  router.get(
    "/api/tax/:year/rental",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const getMid = makeRequestGetMid();
        const taxYear = parseTaxYear(String(req.params.year));
        const section = await buildRentalSection({
          db: prisma,
          userId: uid(req),
          taxYear,
          getMid,
        });
        res.json(section);
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to load rental helper");
      }
    },
  );

  router.get(
    "/api/tax/:year/rental.csv",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const getMid = makeRequestGetMid();
        const taxYear = parseTaxYear(String(req.params.year));
        const section = await buildRentalSection({
          db: prisma,
          userId: uid(req),
          taxYear,
          getMid,
        });
        const csv = rentalCsv(section);
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="rental-${taxYear}.csv"`,
        );
        res.send(csv);
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to export rental CSV");
      }
    },
  );

  router.get(
    "/api/tax/:year/crypto-pit",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const getMid = makeRequestGetMid();
        const taxYear = parseTaxYear(String(req.params.year));
        const mode = parseMode(req.query.mode);
        const section = await resolveCryptoPitSection({
          db: prisma,
          userId: uid(req),
          taxYear,
          getMid,
          mode,
        });
        res.json(section);
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to load crypto PIT");
      }
    },
  );

  router.post(
    "/api/tax/:year/crypto-pit/freeze",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const getMid = makeRequestGetMid();
        const taxYear = parseTaxYear(String(req.params.year));
        const { section } = await freezeCryptoPitSnapshot({
          db: prisma,
          userId: uid(req),
          taxYear,
          getMid,
        });
        res.status(201).json(section);
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to freeze crypto PIT snapshot");
      }
    },
  );

  router.get(
    "/api/tax/:year/crypto-pit.csv",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const getMid = makeRequestGetMid();
        const taxYear = parseTaxYear(String(req.params.year));
        const mode = parseMode(req.query.mode);
        const section = await resolveCryptoPitSection({
          db: prisma,
          userId: uid(req),
          taxYear,
          getMid,
          mode,
        });
        const csv = cryptoPitCsv(section);
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="crypto-pit-${taxYear}.csv"`,
        );
        res.send(csv);
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to export crypto PIT CSV");
      }
    },
  );

  return router;
}
