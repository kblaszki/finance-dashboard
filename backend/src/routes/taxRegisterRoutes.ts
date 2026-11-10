import { Router } from "express";
import type { AuthedRequest } from "../auth";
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
import {
  createWrapperEvent,
  deleteWrapperEvent,
  listWrapperEvents,
} from "../domain/taxWrapperEvents";
import { badRequest, conflict } from "../lib/errors";
import { handleRouteError, notFound, parseIdParam } from "./httpSupport";
import {
  carryforwardPayload,
  isUniqueConstraintError,
  makeRequestGetMid,
  parseTaxYear,
  type TaxDeps,
} from "./taxSupport";

/** Carryforward CRUD, checklist, wrappers, pre-sell simulator. */
export function createTaxRegisterRouter(deps: TaxDeps): Router {
  const router = Router();
  const { prisma, requireAuth, uid } = deps;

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
        if (Number(remaining) > Number(original)) {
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
        const getMid = makeRequestGetMid(prisma);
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

  return router;
}
