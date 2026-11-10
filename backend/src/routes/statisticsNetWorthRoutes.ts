import { Router } from "express";
import type { AuthedRequest } from "../auth";
import { getMidOnOrBefore, getMidRowOnOrBefore } from "../domain/fxRates";
import { loadValuationsForAsOfReplay } from "../domain/instrumentValuations";
import { minorToDecimal } from "../domain/money";
import {
  aggregateNetWorth,
  parseReportingCurrencyParam,
  valuationDateForMonth,
} from "../domain/netWorth";
import { aggregateNetWorthHistory } from "../domain/netWorthHistory";
import { resolveOpeningEffectiveAt } from "../domain/accountBalanceHistory";
import {
  bondGrossByAccountIds,
  bondGrossFromPositions,
  loadBondPositionsForAccounts,
  mergeHoldingsWithBondGross,
} from "../domain/bondPositions";
import {
  loadMetalPositionsForAccounts,
  loadMetalValuationsForReplay,
  metalGrossByAccountIds,
  metalGrossFromPositionsAsOf,
} from "../domain/metalPositions";
import {
  holdingsValueByAccountIds,
  holdingsValuesAsOf,
} from "../domain/portfolioValuation";
import { parseMonthParam } from "../domain/categoryBreakdown";
import { listMonthsEndingAt, parseMonthsParam } from "../domain/cashflowStats";
import {
  assertNetWorthHistoryTradeCap,
  assertNetWorthHistoryTxCap,
  NET_WORTH_HISTORY_TRADE_CAP,
  NET_WORTH_HISTORY_TX_CAP,
} from "../domain/rowCaps";
import { handleRouteError } from "./httpSupport";
import type { StatisticsDeps } from "./statisticsSupport";

export function createStatisticsNetWorthRouter(deps: StatisticsDeps): Router {
  const router = Router();
  const { prisma, requireAuth, uid } = deps;

  router.get(
    "/api/statistics/net-worth",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const currency = parseReportingCurrencyParam(req.query.currency);
        const asOf = new Date();
        const asOfDay = new Date(
          Date.UTC(asOf.getUTCFullYear(), asOf.getUTCMonth(), asOf.getUTCDate()),
        );
        const accounts = await prisma.account.findMany({
          where: { userId: uid(req) },
          select: {
            id: true,
            accountType: true,
            currency: true,
            cashBalance: true,
          },
        });
        const accountIds = accounts.map((a) => a.id);
        const getMid = (code: "EUR" | "USD", asOfDate: Date) =>
          getMidOnOrBefore(prisma, code, asOfDate);
        const holdingsByAccount = mergeHoldingsWithBondGross(
          mergeHoldingsWithBondGross(
            await holdingsValueByAccountIds(prisma, accountIds),
            await bondGrossByAccountIds(prisma, accountIds, asOfDay),
          ),
          await metalGrossByAccountIds(
            prisma,
            accounts.map((a) => ({ id: a.id, currency: a.currency })),
            getMid,
            asOfDay,
          ),
        );
        res.json(
          await aggregateNetWorth({
            currency,
            asOf: asOfDay,
            accounts: accounts.map((account) => ({
              accountType: account.accountType,
              currency: account.currency,
              cashBalance: minorToDecimal(account.cashBalance),
              holdingsValue: holdingsByAccount.get(account.id) ?? 0,
            })),
            getMid,
            getMidRow: async (code, asOfDate) => {
              const row = await getMidRowOnOrBefore(prisma, code, asOfDate);
              return { mid: row.mid, rateDate: row.rateDate };
            },
          }),
        );
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to load net worth");
      }
    },
  );

  router.get(
    "/api/statistics/net-worth-history",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const currency = parseReportingCurrencyParam(req.query.currency);
        const monthCount = parseMonthsParam(req.query.months);
        const asOfToday = new Date();
        const currentMonth = `${asOfToday.getUTCFullYear()}-${String(asOfToday.getUTCMonth() + 1).padStart(2, "0")}`;
        const anchorMonth =
          req.query.month === undefined ||
          req.query.month === null ||
          req.query.month === ""
            ? currentMonth
            : String(req.query.month);
        // Reject future anchors via valuationDateForMonth
        valuationDateForMonth(anchorMonth, asOfToday);
        const months = listMonthsEndingAt(anchorMonth, monthCount);
        const { end: historyEnd } = (() => {
          const last = months[months.length - 1]!;
          const valuation = valuationDateForMonth(last, asOfToday);
          return {
            end: new Date(
              Date.UTC(
                valuation.getUTCFullYear(),
                valuation.getUTCMonth(),
                valuation.getUTCDate() + 1,
              ),
            ),
          };
        })();

        const userId = uid(req);
        const accounts = await prisma.account.findMany({
          where: { userId },
          select: {
            id: true,
            accountType: true,
            currency: true,
            openingBalance: true,
            openingCashAsOf: true,
            createdAt: true,
          },
        });
        const accountIds = accounts.map((a) => a.id);
        const rows =
          accountIds.length === 0
            ? []
            : await prisma.cashTransaction.findMany({
                where: {
                  accountId: { in: accountIds },
                  occurredAt: { lt: historyEnd },
                },
                select: {
                  accountId: true,
                  type: true,
                  amount: true,
                  occurredAt: true,
                },
                orderBy: [{ occurredAt: "asc" }, { id: "asc" }],
                take: NET_WORTH_HISTORY_TX_CAP + 1,
              });
        assertNetWorthHistoryTxCap(rows.length);

        const txsByAccount = new Map<
          number,
          Array<{ type: string; amount: number; occurredAt: Date }>
        >();
        for (const row of rows) {
          const list = txsByAccount.get(row.accountId) ?? [];
          list.push({
            type: row.type,
            amount: row.amount,
            occurredAt: row.occurredAt,
          });
          txsByAccount.set(row.accountId, list);
        }

        const assetTrades =
          accountIds.length === 0
            ? []
            : await prisma.assetTrade.findMany({
                where: {
                  accountId: { in: accountIds },
                  occurredAt: { lt: historyEnd },
                },
                select: {
                  accountId: true,
                  instrumentId: true,
                  side: true,
                  quantity: true,
                  occurredAt: true,
                },
                take: NET_WORTH_HISTORY_TRADE_CAP + 1,
              });
        assertNetWorthHistoryTradeCap(assetTrades.length);
        const instrumentIds = [
          ...new Set(assetTrades.map((t) => t.instrumentId)),
        ];
        const { start: windowStart } = parseMonthParam(months[0]!);
        const valuations = await loadValuationsForAsOfReplay(
          prisma,
          instrumentIds,
          windowStart,
          historyEnd,
        );
        const bondPositions = await loadBondPositionsForAccounts(
          prisma,
          accountIds,
        );
        const metalPositions = await loadMetalPositionsForAccounts(
          prisma,
          accountIds,
        );
        const metalReplay = await loadMetalValuationsForReplay(
          prisma,
          windowStart,
          historyEnd,
        );
        const currencyById = new Map(
          accounts.map((a) => [a.id, a.currency] as const),
        );
        const getMid = (code: "EUR" | "USD", asOfDate: Date) =>
          getMidOnOrBefore(prisma, code, asOfDate);

        res.json(
          await aggregateNetWorthHistory({
            currency,
            months,
            asOfToday,
            accounts: accounts.map((account) => {
              const transactions = txsByAccount.get(account.id) ?? [];
              const oldestOccurredAt = transactions[0]?.occurredAt ?? null;
              return {
                id: account.id,
                accountType: account.accountType,
                currency: account.currency,
                openingBalanceMinor: account.openingBalance,
                openingEffectiveAt: resolveOpeningEffectiveAt(
                  account,
                  oldestOccurredAt,
                ),
                transactions,
              };
            }),
            holdingsValueForExclusive: async (exclusive) => {
              const withBonds = mergeHoldingsWithBondGross(
                holdingsValuesAsOf(
                  accountIds,
                  assetTrades,
                  valuations,
                  exclusive,
                ),
                bondGrossFromPositions(bondPositions, exclusive),
              );
              return mergeHoldingsWithBondGross(
                withBonds,
                await metalGrossFromPositionsAsOf(
                  metalPositions,
                  currencyById,
                  metalReplay.instruments,
                  metalReplay.valuations,
                  exclusive,
                  getMid,
                ),
              );
            },
            getMidRow: async (code, asOfDate) => {
              const row = await getMidRowOnOrBefore(prisma, code, asOfDate);
              return { mid: row.mid, rateDate: row.rateDate };
            },
          }),
        );
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to load net-worth history");
      }
    },
  );

  return router;
}
