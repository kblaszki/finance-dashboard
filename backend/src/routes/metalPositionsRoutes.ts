import { Router } from "express";
import type { PrismaClient } from "@prisma/client";
import type { AuthedRequest } from "../auth";
import { getMidOnOrBefore } from "../domain/fxRates";
import {
  assertPreciousMetalAccount,
  loadMetalSpotPrices,
  metalPositionPayload,
  parseMetalPositionCreate,
  parseMetalPositionPatch,
} from "../domain/metalPositions";
import { findOwnedAccount } from "../domain/ownedAccount";
import { handleRouteError, notFound, parseIdParam } from "./httpSupport";

export type MetalPositionsDeps = {
  prisma: PrismaClient;
  requireAuth: (req: AuthedRequest, res: any, next: any) => void;
  uid: (req: AuthedRequest) => number;
};

export function createMetalPositionsRouter(deps: MetalPositionsDeps): Router {
  const router = Router();
  const { prisma, requireAuth, uid } = deps;

  const getMid = (code: "EUR" | "USD", asOf: Date) =>
    getMidOnOrBefore(prisma, code, asOf);

  router.get(
    "/api/accounts/:accountId/metal-positions",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const accountId = parseIdParam(req.params.accountId, "accountId");
        const account = await findOwnedAccount(prisma, uid(req), accountId);
        assertPreciousMetalAccount(account);
        const positions = await prisma.metalPosition.findMany({
          where: { accountId },
          orderBy: [{ metal: "asc" }, { id: "asc" }],
        });
        const asOf = new Date();
        const prices = await loadMetalSpotPrices(prisma);
        const rows = await Promise.all(
          positions.map((p) =>
            metalPositionPayload(p, account.currency, prices, getMid, asOf),
          ),
        );
        const round2 = (n: number) => Math.round(n * 100) / 100;
        const totals = {
          fineMassGrams: round2(
            rows.reduce((s, r) => s + r.valuation.fineMassGrams, 0),
          ),
          grossValue: round2(
            rows.reduce(
              (s, r) => s + (r.valuation.grossValueAccountCcy ?? 0),
              0,
            ),
          ),
          costBasis: round2(
            rows.reduce(
              (s, r) => s + (r.valuation.costBasisAccountCcy ?? 0),
              0,
            ),
          ),
          unrealizedPnl: round2(
            rows.reduce(
              (s, r) => s + (r.valuation.unrealizedPnlAccountCcy ?? 0),
              0,
            ),
          ),
          priceMissing: rows.some((r) => r.valuation.priceMissing),
        };
        res.json({ positions: rows, totals });
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to list metal positions");
      }
    },
  );

  router.post(
    "/api/accounts/:accountId/metal-positions",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const accountId = parseIdParam(req.params.accountId, "accountId");
        const account = await findOwnedAccount(prisma, uid(req), accountId);
        assertPreciousMetalAccount(account);
        const input = parseMetalPositionCreate(req.body ?? {});
        const position = await prisma.metalPosition.create({
          data: {
            accountId,
            metal: input.metal,
            form: input.form,
            quantity: input.quantity,
            unitMassGrams: input.unitMassGrams,
            purity: input.purity,
            purchasedAt: input.purchasedAt,
            unitCost: input.unitCost,
            costCurrency: input.costCurrency,
            notes: input.notes,
          },
        });
        const prices = await loadMetalSpotPrices(prisma);
        res
          .status(201)
          .json(
            await metalPositionPayload(
              position,
              account.currency,
              prices,
              getMid,
            ),
          );
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to create metal position");
      }
    },
  );

  router.patch(
    "/api/accounts/:accountId/metal-positions/:id",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const accountId = parseIdParam(req.params.accountId, "accountId");
        const id = parseIdParam(req.params.id);
        const account = await findOwnedAccount(prisma, uid(req), accountId);
        assertPreciousMetalAccount(account);
        const existing = await prisma.metalPosition.findFirst({
          where: { id, accountId },
        });
        if (!existing) throw notFound("Metal position not found");
        const patch = parseMetalPositionPatch(req.body ?? {});
        const position = await prisma.metalPosition.update({
          where: { id },
          data: {
            ...(patch.metal !== undefined ? { metal: patch.metal } : {}),
            ...(patch.form !== undefined ? { form: patch.form } : {}),
            ...(patch.quantity !== undefined ? { quantity: patch.quantity } : {}),
            ...(patch.unitMassGrams !== undefined
              ? { unitMassGrams: patch.unitMassGrams }
              : {}),
            ...(patch.purity !== undefined ? { purity: patch.purity } : {}),
            ...(patch.purchasedAt !== undefined
              ? { purchasedAt: patch.purchasedAt }
              : {}),
            ...(patch.unitCost !== undefined ? { unitCost: patch.unitCost } : {}),
            ...(patch.costCurrency !== undefined
              ? { costCurrency: patch.costCurrency }
              : {}),
            ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
          },
        });
        const prices = await loadMetalSpotPrices(prisma);
        res.json(
          await metalPositionPayload(
            position,
            account.currency,
            prices,
            getMid,
          ),
        );
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to update metal position");
      }
    },
  );

  router.delete(
    "/api/accounts/:accountId/metal-positions/:id",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const accountId = parseIdParam(req.params.accountId, "accountId");
        const id = parseIdParam(req.params.id);
        const account = await findOwnedAccount(prisma, uid(req), accountId);
        assertPreciousMetalAccount(account);
        const existing = await prisma.metalPosition.findFirst({
          where: { id, accountId },
        });
        if (!existing) throw notFound("Metal position not found");
        await prisma.metalPosition.delete({ where: { id } });
        res.status(204).send();
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to delete metal position");
      }
    },
  );

  return router;
}
