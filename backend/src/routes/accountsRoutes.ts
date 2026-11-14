import { Router } from "express";
import type { Account, Prisma, PrismaClient } from "@prisma/client";
import { Prisma as PrismaNS } from "@prisma/client";
import type { AuthedRequest } from "../auth";
import {
  aggregateAccountBalanceHistory,
  listMonthsEndingAt,
  parseMonthsParam,
  resolveBalanceHistoryMonth,
} from "../domain/accountBalanceHistory";
import { parseAccountType } from "../domain/accountTypes";
import { parseRentalTaxMethod } from "../domain/rental";
import { assertFxCurrency } from "../domain/fx";
import { decimalToMinor, minorToMajor, parseOpeningBalance } from "../domain/money";
import { findOwnedAccount } from "../domain/ownedAccount";
import {
  resolveOpeningEffectiveAt,
} from "../domain/accountBalanceHistory";
import { loadValuationsForAsOfReplay } from "../domain/instrumentValuations";
import {
  bondGrossByAccountIds,
  bondGrossFromPositions,
  loadBondPositionsForAccounts,
  mergeHoldingsWithBondGross,
} from "../domain/bondPositions";
import { getMidOnOrBefore } from "../domain/fxRates";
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
import {
  assertBalanceHistoryTradeCap,
  assertBalanceHistoryTxCap,
  BALANCE_HISTORY_TRADE_CAP,
  BALANCE_HISTORY_TX_CAP,
} from "../domain/rowCaps";
import { parseMonthParam } from "../domain/categoryBreakdown";
import {
  badRequest,
  conflict,
  handleRouteError,
  parseIdParam,
  parseRequiredString,
} from "./httpSupport";

type AccountsDeps = {
  prisma: PrismaClient;
  requireAuth: (req: AuthedRequest, res: any, next: any) => void;
  uid: (req: AuthedRequest) => number;
};

function normalizeAccountCurrency(value: unknown): string {
  if (value === undefined || value === null || value === "") {
    return "PLN";
  }
  return assertFxCurrency(value);
}

function parseOptionalDescription(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const text = String(value).trim();
  if (text.length > 500) throw badRequest("description must be at most 500 characters");
  return text.length ? text : null;
}

function parseOpeningCashAsOf(value: unknown): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) throw badRequest("openingCashAsOf must be a valid date");
  return date;
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof PrismaNS.PrismaClientKnownRequestError && error.code === "P2002"
  );
}

export function accountPayload(
  account: Account,
  equity: { holdingsValue?: number } = {},
) {
  const cashBalance = minorToMajor(account.cashBalance);
  const holdingsValue = equity.holdingsValue ?? 0;
  const totalEquity =
    Math.round((cashBalance + holdingsValue) * 100) / 100;
  return {
    id: account.id,
    userId: account.userId,
    accountType: account.accountType,
    name: account.name,
    currency: account.currency,
    cashBalance,
    holdingsValue,
    totalEquity,
    openingBalance: minorToMajor(account.openingBalance),
    openingCashAsOf: account.openingCashAsOf
      ? account.openingCashAsOf.toISOString()
      : null,
    description: account.description,
    rentalTaxMethod: account.rentalTaxMethod ?? null,
    totalBalance: cashBalance,
    createdAt: account.createdAt.toISOString(),
    updatedAt: account.updatedAt.toISOString(),
  };
}

export function createAccountsRouter(deps: AccountsDeps): Router {
  const router = Router();
  const { prisma, requireAuth, uid } = deps;

  router.get("/api/accounts", requireAuth, async (req: AuthedRequest, res) => {
    try {
      const accounts = await prisma.account.findMany({
        where: { userId: uid(req) },
        orderBy: { createdAt: "desc" },
      });
      const accountIds = accounts.map((a) => a.id);
      const getMid = (code: "EUR" | "USD", asOf: Date) =>
        getMidOnOrBefore(prisma, code, asOf);
      const holdingsByAccount = mergeHoldingsWithBondGross(
        mergeHoldingsWithBondGross(
          await holdingsValueByAccountIds(prisma, accountIds),
          await bondGrossByAccountIds(prisma, accountIds),
        ),
        await metalGrossByAccountIds(
          prisma,
          accounts.map((a) => ({ id: a.id, currency: a.currency })),
          getMid,
        ),
      );
      res.json(
        accounts.map((account) =>
          accountPayload(account, {
            holdingsValue: holdingsByAccount.get(account.id) ?? 0,
          }),
        ),
      );
    } catch (e: unknown) {
      handleRouteError(res, e, "Failed to list accounts");
    }
  });

  router.post("/api/accounts", requireAuth, async (req: AuthedRequest, res) => {
    try {
      const body = req.body ?? {};
      const accountType = parseAccountType(body.accountType);

      const name = parseRequiredString(body.name, "name");
      if (name.length > 100) throw badRequest("name must be at most 100 characters");
      const currency = normalizeAccountCurrency(body.currency);
      const openingBalance =
        body.openingBalance === undefined || body.openingBalance === null || body.openingBalance === ""
          ? 0
          : decimalToMinor(parseOpeningBalance(body.openingBalance));
      const openingCashAsOf = parseOpeningCashAsOf(body.openingCashAsOf);
      const description = parseOptionalDescription(body.description);

      const account = await prisma.account.create({
        data: {
          userId: uid(req),
          accountType,
          name,
          currency,
          openingBalance,
          cashBalance: openingBalance,
          openingCashAsOf: openingCashAsOf === undefined ? null : openingCashAsOf,
          description: description === undefined ? null : description,
        },
      });
      res.status(201).json(accountPayload(account));
    } catch (e: unknown) {
      if (isUniqueConstraintError(e)) {
        handleRouteError(res, badRequest("Account name already exists"), "Create account failed");
        return;
      }
      handleRouteError(res, e, "Create account failed");
    }
  });

  router.get("/api/accounts/:id", requireAuth, async (req: AuthedRequest, res) => {
    try {
      const id = parseIdParam(req.params.id);
      const account = await findOwnedAccount(prisma, uid(req), id);
      const getMid = (code: "EUR" | "USD", asOf: Date) =>
        getMidOnOrBefore(prisma, code, asOf);
      const holdingsByAccount = mergeHoldingsWithBondGross(
        mergeHoldingsWithBondGross(
          await holdingsValueByAccountIds(prisma, [id]),
          await bondGrossByAccountIds(prisma, [id]),
        ),
        await metalGrossByAccountIds(
          prisma,
          [{ id, currency: account.currency }],
          getMid,
        ),
      );
      res.json(
        accountPayload(account, {
          holdingsValue: holdingsByAccount.get(id) ?? 0,
        }),
      );
    } catch (e: unknown) {
      handleRouteError(res, e, "Failed to load account");
    }
  });

  router.get(
    "/api/accounts/:id/balance-history",
    requireAuth,
    async (req: AuthedRequest, res) => {
      try {
        const id = parseIdParam(req.params.id);
        const account = await findOwnedAccount(prisma, uid(req), id);
        const { month, end } = resolveBalanceHistoryMonth(req.query.month);
        const monthCount = parseMonthsParam(req.query.months);
        const months = listMonthsEndingAt(month, monthCount);
        const rows = await prisma.cashTransaction.findMany({
          where: {
            accountId: id,
            occurredAt: { lt: end },
          },
          select: {
            type: true,
            amount: true,
            occurredAt: true,
          },
          orderBy: [{ occurredAt: "asc" }, { id: "asc" }],
          take: BALANCE_HISTORY_TX_CAP + 1,
        });
        assertBalanceHistoryTxCap(rows.length);
        const oldestOccurredAt = rows[0]?.occurredAt ?? null;

        const assetTrades = await prisma.assetTrade.findMany({
          where: {
            accountId: id,
            occurredAt: { lt: end },
          },
          select: {
            accountId: true,
            instrumentId: true,
            side: true,
            quantity: true,
            occurredAt: true,
          },
          take: BALANCE_HISTORY_TRADE_CAP + 1,
        });
        assertBalanceHistoryTradeCap(assetTrades.length);
        const instrumentIds = [
          ...new Set(assetTrades.map((t) => t.instrumentId)),
        ];
        const { start: windowStart } = parseMonthParam(months[0]!);
        const valuations = await loadValuationsForAsOfReplay(
          prisma,
          instrumentIds,
          windowStart,
          end,
        );
        const bondPositions = await loadBondPositionsForAccounts(prisma, [id]);
        const metalPositions = await loadMetalPositionsForAccounts(prisma, [
          id,
        ]);
        const metalReplay = await loadMetalValuationsForReplay(
          prisma,
          windowStart,
          end,
        );
        const getMid = (code: "EUR" | "USD", asOf: Date) =>
          getMidOnOrBefore(prisma, code, asOf);
        const currencyById = new Map([[id, account.currency]]);
        const holdingsValueByMonth = new Map<string, number>();
        for (const monthKey of months) {
          const { end: exclusive } = parseMonthParam(monthKey);
          const withBonds = mergeHoldingsWithBondGross(
            holdingsValuesAsOf([id], assetTrades, valuations, exclusive),
            bondGrossFromPositions(bondPositions, exclusive),
          );
          const byAccount = mergeHoldingsWithBondGross(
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
          holdingsValueByMonth.set(monthKey, byAccount.get(id) ?? 0);
        }

        res.json(
          aggregateAccountBalanceHistory(
            account.id,
            account.currency,
            months,
            account.openingBalance,
            rows,
            resolveOpeningEffectiveAt(account, oldestOccurredAt),
            holdingsValueByMonth,
          ),
        );
      } catch (e: unknown) {
        handleRouteError(res, e, "Failed to load balance history");
      }
    },
  );

  router.patch("/api/accounts/:id", requireAuth, async (req: AuthedRequest, res) => {
    try {
      const id = parseIdParam(req.params.id);
      const account = await findOwnedAccount(prisma, uid(req), id);

      const body = req.body ?? {};
      const data: Prisma.AccountUpdateInput = {};

      if (body.name !== undefined) {
        const name = parseRequiredString(body.name, "name");
        if (name.length > 100) throw badRequest("name must be at most 100 characters");
        data.name = name;
      }
      if (body.currency !== undefined) {
        data.currency = normalizeAccountCurrency(body.currency);
      }
      if (body.description !== undefined) {
        data.description = parseOptionalDescription(body.description) ?? null;
      }
      if (body.rentalTaxMethod !== undefined) {
        if (account.accountType !== "REAL_ESTATE") {
          throw badRequest("rentalTaxMethod is only valid for REAL_ESTATE accounts");
        }
        data.rentalTaxMethod = parseRentalTaxMethod(body.rentalTaxMethod);
      }

      if (Object.keys(data).length === 0) {
        throw badRequest("No updatable fields provided");
      }

      const updated = await prisma.$transaction(async (tx) => {
        if (
          data.currency !== undefined &&
          String(data.currency) !== account.currency
        ) {
          const txCount = await tx.cashTransaction.count({
            where: { accountId: id },
          });
          if (txCount > 0) {
            throw conflict(
              "Cannot change currency while the account has transactions",
            );
          }
        }
        return tx.account.update({
          where: { id },
          data,
        });
      });
      const getMid = (code: "EUR" | "USD", asOf: Date) =>
        getMidOnOrBefore(prisma, code, asOf);
      const holdingsByAccount = mergeHoldingsWithBondGross(
        mergeHoldingsWithBondGross(
          await holdingsValueByAccountIds(prisma, [id]),
          await bondGrossByAccountIds(prisma, [id]),
        ),
        await metalGrossByAccountIds(
          prisma,
          [{ id, currency: updated.currency }],
          getMid,
        ),
      );
      res.json(
        accountPayload(updated, {
          holdingsValue: holdingsByAccount.get(id) ?? 0,
        }),
      );
    } catch (e: unknown) {
      if (isUniqueConstraintError(e)) {
        handleRouteError(res, badRequest("Account name already exists"), "Update account failed");
        return;
      }
      handleRouteError(res, e, "Update account failed");
    }
  });

  router.delete("/api/accounts/:id", requireAuth, async (req: AuthedRequest, res) => {
    try {
      const id = parseIdParam(req.params.id);
      await findOwnedAccount(prisma, uid(req), id);
      await prisma.$transaction(async (tx) => {
        const transferCount = await tx.cashTransfer.count({
          where: {
            OR: [{ fromAccountId: id }, { toAccountId: id }],
          },
        });
        if (transferCount > 0) {
          throw conflict(
            "Cannot delete account while it has transfers; delete transfers first",
          );
        }
        const tradeCount = await tx.assetTrade.count({
          where: { accountId: id },
        });
        if (tradeCount > 0) {
          throw conflict(
            "Cannot delete account while it has asset trades; reverse or delete trades first",
          );
        }
        const metalCount = await tx.metalPosition.count({
          where: { accountId: id },
        });
        if (metalCount > 0) {
          throw conflict(
            "Cannot delete account while it has metal positions; delete metal positions first",
          );
        }
        const bondCount = await tx.bondPosition.count({
          where: { accountId: id },
        });
        if (bondCount > 0) {
          throw conflict(
            "Cannot delete account while it has bond positions; delete bond positions first",
          );
        }
        await tx.account.delete({ where: { id } });
      });
      res.status(204).send();
    } catch (e: unknown) {
      handleRouteError(res, e, "Delete account failed");
    }
  });

  return router;
}
