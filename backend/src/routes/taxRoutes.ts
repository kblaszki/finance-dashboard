import { Router } from "express";
import type { PrismaClient } from "@prisma/client";
import type { AuthedRequest } from "../auth";
import { getMidOnOrBefore } from "../domain/fxRates";
import { pit38Csv } from "../domain/pit38";
import {
  freezePit38Snapshot,
  resolvePit38Report,
} from "../domain/taxSnapshot";
import { badRequest } from "../lib/errors";
import { handleRouteError } from "./httpSupport";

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

  const getMid = (currency: "EUR" | "USD", asOf: Date) =>
    getMidOnOrBefore(prisma, currency, asOf);

  router.get(
    "/api/tax/:year/pit38",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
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

  return router;
}
