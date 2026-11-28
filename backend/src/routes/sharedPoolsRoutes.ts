import { Router } from "express";
import { Prisma as PrismaNS, type PrismaClient } from "@prisma/client";
import type { AuthedRequest } from "../auth";
import { badRequest } from "../lib/errors";
import {
  clearPoolTxOverride,
  createSharedContribution,
  createSharedPerson,
  createSharedPool,
  deleteSharedContribution,
  deleteSharedPerson,
  deleteSharedPool,
  getSharedPool,
  listSharedPeople,
  listSharedPools,
  setPoolTxOverride,
  updateSharedContribution,
  updateSharedPerson,
  updateSharedPool,
} from "../domain/sharedPools";
import { handleRouteError, parseIdParam } from "./httpSupport";

type SharedPoolsDeps = {
  prisma: PrismaClient;
  requireAuth: (req: AuthedRequest, res: any, next: any) => void;
  uid: (req: AuthedRequest) => number;
};

function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof PrismaNS.PrismaClientKnownRequestError && error.code === "P2002";
}

export function createSharedPoolsRouter(deps: SharedPoolsDeps): Router {
  const router = Router();
  const { prisma, requireAuth, uid } = deps;

  router.get("/api/shared-people", requireAuth, async (req: AuthedRequest, res) => {
    try {
      res.json(await listSharedPeople(prisma, uid(req)));
    } catch (error: unknown) {
      handleRouteError(res, error, "Failed to list people");
    }
  });

  router.post("/api/shared-people", requireAuth, async (req: AuthedRequest, res) => {
    try {
      const created = await createSharedPerson(prisma, uid(req), req.body);
      res.status(201).json(created);
    } catch (error: unknown) {
      if (isUniqueConstraintError(error)) {
        handleRouteError(res, badRequest("A person with this name already exists"), "Create person failed");
        return;
      }
      handleRouteError(res, error, "Create person failed");
    }
  });

  router.patch("/api/shared-people/:id", requireAuth, async (req: AuthedRequest, res) => {
    try {
      const updated = await updateSharedPerson(
        prisma,
        uid(req),
        parseIdParam(req.params.id),
        req.body,
      );
      res.json(updated);
    } catch (error: unknown) {
      if (isUniqueConstraintError(error)) {
        handleRouteError(res, badRequest("A person with this name already exists"), "Update person failed");
        return;
      }
      handleRouteError(res, error, "Update person failed");
    }
  });

  router.delete("/api/shared-people/:id", requireAuth, async (req: AuthedRequest, res) => {
    try {
      await deleteSharedPerson(prisma, uid(req), parseIdParam(req.params.id));
      res.status(204).send();
    } catch (error: unknown) {
      handleRouteError(res, error, "Delete person failed");
    }
  });

  router.get("/api/shared-pools", requireAuth, async (req: AuthedRequest, res) => {
    try {
      res.json(await listSharedPools(prisma, uid(req)));
    } catch (error: unknown) {
      handleRouteError(res, error, "Failed to list shared pools");
    }
  });

  router.post("/api/shared-pools", requireAuth, async (req: AuthedRequest, res) => {
    try {
      const created = await createSharedPool(prisma, uid(req), req.body);
      res.status(201).json(created);
    } catch (error: unknown) {
      handleRouteError(res, error, "Create shared pool failed");
    }
  });

  router.get("/api/shared-pools/:id", requireAuth, async (req: AuthedRequest, res) => {
    try {
      res.json(await getSharedPool(prisma, uid(req), parseIdParam(req.params.id)));
    } catch (error: unknown) {
      handleRouteError(res, error, "Failed to load shared pool");
    }
  });

  router.patch("/api/shared-pools/:id", requireAuth, async (req: AuthedRequest, res) => {
    try {
      const updated = await updateSharedPool(
        prisma,
        uid(req),
        parseIdParam(req.params.id),
        req.body,
      );
      res.json(updated);
    } catch (error: unknown) {
      handleRouteError(res, error, "Update shared pool failed");
    }
  });

  router.delete("/api/shared-pools/:id", requireAuth, async (req: AuthedRequest, res) => {
    try {
      await deleteSharedPool(prisma, uid(req), parseIdParam(req.params.id));
      res.status(204).send();
    } catch (error: unknown) {
      handleRouteError(res, error, "Delete shared pool failed");
    }
  });

  router.post(
    "/api/shared-pools/:id/contributions",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const created = await createSharedContribution(
          prisma,
          uid(req),
          parseIdParam(req.params.id),
          req.body,
        );
        res.status(201).json(created);
      } catch (error: unknown) {
        handleRouteError(res, error, "Create contribution failed");
      }
    },
  );

  router.patch(
    "/api/shared-pools/:id/contributions/:contributionId",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const updated = await updateSharedContribution(
          prisma,
          uid(req),
          parseIdParam(req.params.id),
          parseIdParam(req.params.contributionId, "contributionId"),
          req.body,
        );
        res.json(updated);
      } catch (error: unknown) {
        handleRouteError(res, error, "Update contribution failed");
      }
    },
  );

  router.delete(
    "/api/shared-pools/:id/contributions/:contributionId",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        await deleteSharedContribution(
          prisma,
          uid(req),
          parseIdParam(req.params.id),
          parseIdParam(req.params.contributionId, "contributionId"),
        );
        res.status(204).send();
      } catch (error: unknown) {
        handleRouteError(res, error, "Delete contribution failed");
      }
    },
  );

  router.put(
    "/api/shared-pools/:id/transactions/:txId",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const saved = await setPoolTxOverride(
          prisma,
          uid(req),
          parseIdParam(req.params.id),
          parseIdParam(req.params.txId, "txId"),
          req.body,
        );
        res.json(saved);
      } catch (error: unknown) {
        handleRouteError(res, error, "Update pool transaction failed");
      }
    },
  );

  router.delete(
    "/api/shared-pools/:id/transactions/:txId",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        await clearPoolTxOverride(
          prisma,
          uid(req),
          parseIdParam(req.params.id),
          parseIdParam(req.params.txId, "txId"),
        );
        res.status(204).send();
      } catch (error: unknown) {
        handleRouteError(res, error, "Clear pool transaction failed");
      }
    },
  );

  return router;
}
