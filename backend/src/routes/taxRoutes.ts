import { Router } from "express";
import type { AuthedRequest } from "../auth";
import { pit38Csv } from "../domain/pit38";
import { cryptoPitCsv } from "../domain/cryptoPit";
import { buildRentalSection, rentalCsv } from "../domain/rental";
import { pitZgCsv } from "../domain/pitZg";
import { buildTaxOverview } from "../domain/taxOverview";
import {
  freezeCryptoPitSnapshot,
  freezePit38Snapshot,
  freezePitZgSnapshot,
  resolveCryptoPitSection,
  resolvePit38Report,
  resolvePitZgSection,
} from "../domain/taxSnapshot";
import { handleRouteError } from "./httpSupport";
import { createTaxRegisterRouter } from "./taxRegisterRoutes";
import {
  makeRequestGetMid,
  parseMode,
  parseTaxYear,
  type TaxDeps,
} from "./taxSupport";

export type { TaxDeps } from "./taxSupport";

/** Year reports: overview, PIT-38, PIT/ZG, crypto, rental (+ freeze/CSV). */
export function createTaxReportsRouter(deps: TaxDeps): Router {
  const router = Router();
  const { prisma, requireAuth, uid } = deps;

  router.get(
    "/api/tax/:year/overview",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const getMid = makeRequestGetMid(prisma);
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
        const getMid = makeRequestGetMid(prisma);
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
        const getMid = makeRequestGetMid(prisma);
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
        const getMid = makeRequestGetMid(prisma);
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
    "/api/tax/:year/pit-zg",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const getMid = makeRequestGetMid(prisma);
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
        const getMid = makeRequestGetMid(prisma);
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
        const getMid = makeRequestGetMid(prisma);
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
        const getMid = makeRequestGetMid(prisma);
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
        const getMid = makeRequestGetMid(prisma);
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
        const getMid = makeRequestGetMid(prisma);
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
        const getMid = makeRequestGetMid(prisma);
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
        const getMid = makeRequestGetMid(prisma);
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

/** Composes register + reports routers; same public `/api/tax/*` surface. */
export function createTaxRouter(deps: TaxDeps): Router {
  const router = Router();
  router.use(createTaxRegisterRouter(deps));
  router.use(createTaxReportsRouter(deps));
  return router;
}
