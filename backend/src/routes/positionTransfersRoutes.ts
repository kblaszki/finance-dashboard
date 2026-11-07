import { Router } from "express";
import type { PrismaClient } from "@prisma/client";
import type { AuthedRequest } from "../auth";
import {
  createPositionTransfer,
  listPositionTransfers,
  parsePositionTransferBody,
  positionTransferPayload,
} from "../domain/positionTransfers";
import { handleRouteError, parseIdParam } from "./httpSupport";

export type PositionTransfersDeps = {
  prisma: PrismaClient;
  requireAuth: (req: AuthedRequest, res: any, next: any) => void;
  uid: (req: AuthedRequest) => number;
};

export function createPositionTransfersRouter(
  deps: PositionTransfersDeps,
): Router {
  const router = Router();
  const { prisma, requireAuth, uid } = deps;

  router.get(
    "/api/accounts/:accountId/position-transfers",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const accountId = parseIdParam(req.params.accountId, "accountId");
        const rows = await listPositionTransfers(prisma, uid(req), accountId);
        res.json(rows.map(positionTransferPayload));
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to list position transfers");
      }
    },
  );

  router.post(
    "/api/accounts/:accountId/position-transfers",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const fromAccountId = parseIdParam(req.params.accountId, "accountId");
        const body = parsePositionTransferBody(
          (req.body ?? {}) as Record<string, unknown>,
        );
        const created = await createPositionTransfer({
          db: prisma,
          userId: uid(req),
          fromAccountId,
          ...body,
        });
        const full = await prisma.positionTransfer.findUniqueOrThrow({
          where: { id: created.id },
          include: {
            instrument: { select: { symbol: true, name: true } },
          },
        });
        res.status(201).json(positionTransferPayload(full));
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to create position transfer");
      }
    },
  );

  return router;
}
