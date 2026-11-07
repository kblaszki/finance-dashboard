import { Router } from "express";
import type { PrismaClient } from "@prisma/client";
import type { AuthedRequest } from "../auth";
import {
  corporateActionPayload,
  createCorporateAction,
  listCorporateActions,
  parseCorporateActionBody,
} from "../domain/corporateActions";
import { handleRouteError, parseIdParam } from "./httpSupport";

export type CorporateActionsDeps = {
  prisma: PrismaClient;
  requireAuth: (req: AuthedRequest, res: any, next: any) => void;
  uid: (req: AuthedRequest) => number;
};

export function createCorporateActionsRouter(
  deps: CorporateActionsDeps,
): Router {
  const router = Router();
  const { prisma, requireAuth, uid } = deps;

  router.get(
    "/api/accounts/:accountId/corporate-actions",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const accountId = parseIdParam(req.params.accountId, "accountId");
        const rows = await listCorporateActions(prisma, uid(req), accountId);
        res.json(rows.map(corporateActionPayload));
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to list corporate actions");
      }
    },
  );

  router.post(
    "/api/accounts/:accountId/corporate-actions",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const accountId = parseIdParam(req.params.accountId, "accountId");
        const body = parseCorporateActionBody(
          (req.body ?? {}) as Record<string, unknown>,
        );
        const created = await createCorporateAction({
          db: prisma,
          userId: uid(req),
          accountId,
          ...body,
        });
        const full = await prisma.corporateAction.findUniqueOrThrow({
          where: { id: created.id },
          include: {
            instrument: { select: { symbol: true, name: true } },
          },
        });
        res.status(201).json(corporateActionPayload(full));
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to create corporate action");
      }
    },
  );

  return router;
}
