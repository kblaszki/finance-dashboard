import { Router } from "express";
import type { AuthedRequest } from "../auth";
import { CASH_TX_TYPES } from "../domain/cashLedger";
import {
  aggregateCategoryBreakdown,
  parseMonthParam,
} from "../domain/categoryBreakdown";
import {
  aggregateCashflowHistory,
  aggregatePeriodSummary,
  aggregateRollingCashflow12m,
  completeMonthsBefore,
  listMonthsEndingAt,
  parseCurrencyParam,
  parseMonthsParam,
} from "../domain/cashflowStats";
import { getMidOnOrBefore } from "../domain/fxRates";
import { minorToDecimal } from "../domain/money";
import { parseReportingCurrencyParam } from "../domain/netWorth";
import { parseStatsPeriod } from "../domain/statsPeriod";
import { aggregateTagBreakdown } from "../domain/tagBreakdown";
import {
  listRecentCashActivity,
  parseRecentActivityLimit,
} from "../domain/recentActivity";
import {
  assertStatsPeriodRowCap,
  STATS_PERIOD_ROW_CAP,
} from "../domain/rowCaps";
import { handleRouteError } from "./httpSupport";
import { createStatisticsNetWorthRouter } from "./statisticsNetWorthRoutes";
import type { StatisticsDeps } from "./statisticsSupport";


export function createStatisticsRouter(deps: StatisticsDeps): Router {
  const router = Router();
  router.use(createStatisticsNetWorthRouter(deps));
  const { prisma, requireAuth, uid } = deps;

  router.get(
    "/api/statistics/category-breakdown",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const statsPeriod = parseStatsPeriod(req.query.month, req.query.period);
        const { start, end, month, period, label } = statsPeriod;
        const userId = uid(req);
        const [rows, transfers] = await Promise.all([
          prisma.cashTransaction.findMany({
            where: {
              type: { in: [...CASH_TX_TYPES] },
              occurredAt: { gte: start, lt: end },
              account: { userId },
            },
            include: {
              account: { select: { currency: true } },
              category: { select: { id: true, name: true } },
            },
            take: STATS_PERIOD_ROW_CAP + 1,
          }),
          prisma.cashTransfer.findMany({
            where: {
              occurredAt: { gte: start, lt: end },
              userId,
            },
            include: {
              fromAccount: { select: { currency: true } },
              category: { select: { id: true, name: true } },
            },
            take: STATS_PERIOD_ROW_CAP + 1,
          }),
        ]);
        assertStatsPeriodRowCap(rows.length, "Cash transactions");
        assertStatsPeriodRowCap(transfers.length, "Transfers");
        res.json(
          aggregateCategoryBreakdown(
            month,
            rows.map((row) => ({ ...row, amount: minorToDecimal(row.amount) })),
            {
              period,
              label,
              transferRows: transfers.map((row) => ({
                amountFrom: minorToDecimal(row.amountFrom),
                categoryId: row.categoryId,
                fromAccount: row.fromAccount,
                category: row.category,
              })),
            },
          ),
        );
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to load category breakdown");
      }
    },
  );

  router.get(
    "/api/statistics/period-summary",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const statsPeriod = parseStatsPeriod(req.query.month, req.query.period);
        const { start, end, month, period, label } = statsPeriod;
        const currency = parseReportingCurrencyParam(req.query.currency);
        const userId = uid(req);
        const [rows, transfers] = await Promise.all([
          prisma.cashTransaction.findMany({
            where: {
              type: { in: [...CASH_TX_TYPES] },
              occurredAt: { gte: start, lt: end },
              account: { userId },
            },
            include: {
              account: { select: { currency: true } },
            },
            take: STATS_PERIOD_ROW_CAP + 1,
          }),
          prisma.cashTransfer.findMany({
            where: {
              occurredAt: { gte: start, lt: end },
              userId,
            },
            include: {
              fromAccount: { select: { currency: true } },
            },
            take: STATS_PERIOD_ROW_CAP + 1,
          }),
        ]);
        assertStatsPeriodRowCap(rows.length, "Cash transactions");
        assertStatsPeriodRowCap(transfers.length, "Transfers");
        res.json(
          await aggregatePeriodSummary(
            month,
            currency,
            rows.map((row) => ({ ...row, amount: minorToDecimal(row.amount) })),
            {
              period,
              label,
              transferRows: transfers.map((row) => ({
                amountFrom: minorToDecimal(row.amountFrom),
                occurredAt: row.occurredAt,
                fromAccount: row.fromAccount,
              })),
              getMid: (code, asOfDate) =>
                getMidOnOrBefore(prisma, code, asOfDate),
            },
          ),
        );
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to load period summary");
      }
    },
  );

  router.get(
    "/api/statistics/tag-breakdown",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const statsPeriod = parseStatsPeriod(req.query.month, req.query.period);
        const { start, end, month, period, label } = statsPeriod;
        const currency = parseCurrencyParam(req.query.currency);
        const rows = await prisma.cashTransaction.findMany({
          where: {
            type: { in: [...CASH_TX_TYPES] },
            occurredAt: { gte: start, lt: end },
            account: { userId: uid(req), currency },
          },
          include: {
            account: { select: { currency: true } },
            cashTransactionTags: {
              include: { tag: { select: { id: true, name: true } } },
            },
          },
          take: STATS_PERIOD_ROW_CAP + 1,
        });
        assertStatsPeriodRowCap(rows.length, "Cash transactions");
        res.json(
          aggregateTagBreakdown(
            month,
            currency,
            rows.map((row) => ({
              type: row.type,
              amount: minorToDecimal(row.amount),
              account: row.account,
              cashTransactionTags: row.cashTransactionTags,
            })),
            { period, label },
          ),
        );
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to load tag breakdown");
      }
    },
  );

  router.get(
    "/api/statistics/cashflow-history",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const statsPeriod = parseStatsPeriod(req.query.month, req.query.period);
        const currency = parseReportingCurrencyParam(req.query.currency);
        const monthCount = parseMonthsParam(req.query.months);
        const months = listMonthsEndingAt(statsPeriod.endMonth, monthCount);
        const { start } = parseMonthParam(months[0]!);
        const { end } = parseMonthParam(statsPeriod.endMonth);
        const rows = await prisma.cashTransaction.findMany({
          where: {
            type: { in: [...CASH_TX_TYPES] },
            occurredAt: { gte: start, lt: end },
            account: { userId: uid(req) },
          },
          include: {
            account: { select: { currency: true } },
          },
          take: STATS_PERIOD_ROW_CAP + 1,
        });
        assertStatsPeriodRowCap(rows.length, "Cash transactions");
        res.json(
          await aggregateCashflowHistory(
            months,
            currency,
            rows.map((row) => ({ ...row, amount: minorToDecimal(row.amount) })),
            (code, asOfDate) => getMidOnOrBefore(prisma, code, asOfDate),
          ),
        );
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to load cashflow history");
      }
    },
  );

  router.get(
    "/api/statistics/cashflow-rolling-12m",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const currency = parseReportingCurrencyParam(req.query.currency);
        const asOf = new Date();
        const months = completeMonthsBefore(asOf, 12);
        const { start } = parseMonthParam(months[0]!);
        const { start: currentStart } = parseMonthParam(
          `${asOf.getUTCFullYear()}-${String(asOf.getUTCMonth() + 1).padStart(2, "0")}`,
        );
        const rows = await prisma.cashTransaction.findMany({
          where: {
            type: { in: [...CASH_TX_TYPES] },
            occurredAt: { gte: start, lt: currentStart },
            account: { userId: uid(req) },
          },
          include: {
            account: { select: { currency: true } },
          },
          take: STATS_PERIOD_ROW_CAP + 1,
        });
        assertStatsPeriodRowCap(rows.length, "Cash transactions");
        res.json(
          await aggregateRollingCashflow12m(
            currency,
            rows.map((row) => ({ ...row, amount: minorToDecimal(row.amount) })),
            (code, asOfDate) => getMidOnOrBefore(prisma, code, asOfDate),
            asOf,
          ),
        );
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to load rolling cashflow");
      }
    },
  );

  router.get(
    "/api/statistics/recent-activity",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const limit = parseRecentActivityLimit(req.query.limit);
        const body = await listRecentCashActivity(prisma, uid(req), limit);
        res.json(body);
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to load recent activity");
      }
    },
  );

  return router;
}
