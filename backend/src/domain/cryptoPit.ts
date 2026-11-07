import { createHash } from "node:crypto";
import { Prisma, type PrismaClient } from "@prisma/client";
import { type GetMidFn } from "./fx";
import { realizedPnl, type CloseAllocation } from "./lots";
import { fxWarsawYmd } from "./pit38";
import {
  taxYearBoundsWarsaw,
  taxYearOccurredAtWindow,
  warsawYmd,
} from "./taxCalendar";
import { amountToPlnAtFxYmd, costSlicesToPln } from "./taxFx";
import { resolveTaxRuleset, TAX_DISCLAIMER } from "./taxRuleset";

type Db = PrismaClient;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Lean securities-style FIFO disclaimer (not annual crypto cost-carryforward model). */
export const CRYPTO_PIT_LEAN_NOTE =
  "Lean helper: CRYPTO SELL FIFO like securities (not Polish annual crypto revenues/costs with cost carryforward; crypto↔crypto exchanges not modeled).";

export type CryptoPitSellRow = {
  tradeId: number;
  accountId: number;
  accountName: string;
  instrumentId: number;
  symbol: string;
  name: string;
  occurredAt: string;
  warsawTradeDate: string;
  quantity: number;
  unitPrice: number;
  commission: number;
  currency: string;
  proceeds: number;
  costBasis: number;
  realizedPnl: number;
  proceedsPln: number;
  costBasisPln: number;
  realizedPnlPln: number;
  fxAsOfYmd: string | null;
};

export type CryptoPitSection = {
  taxYear: number;
  rulesetVersion: string;
  disclaimer: string;
  basePln: number;
  taxDuePln: number;
  sells: CryptoPitSellRow[];
  ratesUsed: Array<{ currency: string; rateDate: string; mid: number }>;
  mode: "live" | "frozen";
  stale: boolean;
  frozenAt: string | null;
};

type RateUsed = { currency: string; rateDate: string; mid: number };

/**
 * CRYPTO-account FIFO sells — separate from PIT-38 securities (FR-043 lean).
 */
export async function buildCryptoPitSection(input: {
  db: Db;
  userId: number;
  taxYear: number;
  getMid: GetMidFn;
  mode?: "live" | "frozen";
  stale?: boolean;
  frozenAt?: Date | null;
}): Promise<CryptoPitSection> {
  const ruleset = resolveTaxRuleset(input.taxYear);
  const { startYmd, endYmd } = taxYearBoundsWarsaw(input.taxYear);
  const occurredWindow = taxYearOccurredAtWindow(input.taxYear);

  const trades = await input.db.assetTrade.findMany({
    where: {
      side: "SELL",
      account: { userId: input.userId, accountType: "CRYPTO" },
      occurredAt: occurredWindow,
    },
    include: {
      account: { select: { id: true, name: true, accountType: true } },
      instrument: { select: { id: true, symbol: true, name: true } },
      lotCloses: {
        include: {
          lot: { select: { unitCost: true, openedAt: true } },
        },
      },
    },
    orderBy: [{ occurredAt: "asc" }, { id: "asc" }],
  });

  const sells: CryptoPitSellRow[] = [];
  const ratesUsed = new Map<string, RateUsed>();

  for (const trade of trades) {
    const wYmd = warsawYmd(trade.occurredAt);
    if (wYmd < startYmd || wYmd > endYmd) continue;

    const allocs: CloseAllocation[] = trade.lotCloses.map((c) => ({
      lotId: 0,
      quantity: new Prisma.Decimal(c.quantity),
      unitCost: new Prisma.Decimal(c.lot.unitCost),
      commissionOpenShare: new Prisma.Decimal(c.commissionAllocated),
    }));
    const qty = new Prisma.Decimal(trade.quantity);
    const unitPrice = new Prisma.Decimal(trade.unitPrice);
    const sellCommission = new Prisma.Decimal(trade.commission);
    const proceeds = qty.mul(unitPrice);
    const cost = allocs.reduce(
      (sum, a) => sum.add(a.quantity.mul(a.unitCost)).add(a.commissionOpenShare),
      new Prisma.Decimal(0),
    );
    const pnl = realizedPnl(allocs, unitPrice, sellCommission);

    const fxYmd = fxWarsawYmd(trade.occurredAt, trade.settlementDate);
    const proceedsConv = await amountToPlnAtFxYmd({
      amount: proceeds.toNumber(),
      currency: trade.currency,
      fxWarsawYmd: fxYmd,
      getMid: input.getMid,
      ratesUsed,
    });
    const costBasisPln = await costSlicesToPln({
      currency: trade.currency,
      slices: trade.lotCloses.map((c) => ({
        amountMajor: new Prisma.Decimal(c.quantity)
          .mul(c.lot.unitCost)
          .add(c.commissionAllocated)
          .toNumber(),
        openedAt: c.lot.openedAt,
      })),
      getMid: input.getMid,
      ratesUsed,
    });
    const feeConv = await amountToPlnAtFxYmd({
      amount: sellCommission.toNumber(),
      currency: trade.currency,
      fxWarsawYmd: fxYmd,
      getMid: input.getMid,
      ratesUsed,
    });
    const realizedPnlPln = round2(
      proceedsConv.pln - costBasisPln - feeConv.pln,
    );

    sells.push({
      tradeId: trade.id,
      accountId: trade.accountId,
      accountName: trade.account.name,
      instrumentId: trade.instrumentId,
      symbol: trade.instrument.symbol,
      name: trade.instrument.name,
      occurredAt: trade.occurredAt.toISOString(),
      warsawTradeDate: wYmd,
      quantity: round2(qty.toNumber()),
      unitPrice: round2(unitPrice.toNumber()),
      commission: round2(sellCommission.toNumber()),
      currency: trade.currency,
      proceeds: round2(proceeds.toNumber()),
      costBasis: round2(cost.toNumber()),
      realizedPnl: round2(pnl.toNumber()),
      proceedsPln: round2(proceedsConv.pln),
      costBasisPln: round2(costBasisPln),
      realizedPnlPln,
      fxAsOfYmd: proceedsConv.fxAsOfYmd,
    });
  }

  const basePln = round2(sells.reduce((s, r) => s + r.realizedPnlPln, 0));
  const taxDuePln = round2(Math.max(0, basePln) * ruleset.pit38Rate);

  return {
    taxYear: input.taxYear,
    rulesetVersion: ruleset.rulesetVersion,
    disclaimer: `${TAX_DISCLAIMER} ${CRYPTO_PIT_LEAN_NOTE}`,
    basePln,
    taxDuePln,
    sells,
    ratesUsed: [...ratesUsed.values()],
    mode: input.mode ?? "live",
    stale: input.stale ?? false,
    frozenAt: input.frozenAt ? input.frozenAt.toISOString() : null,
  };
}

export async function hashCryptoPitInputs(
  db: Db,
  userId: number,
  taxYear: number,
): Promise<string> {
  const { startYmd, endYmd } = taxYearBoundsWarsaw(taxYear);
  const occurredWindow = taxYearOccurredAtWindow(taxYear);
  const trades = await db.assetTrade.findMany({
    where: {
      side: "SELL",
      account: { userId, accountType: "CRYPTO" },
      occurredAt: occurredWindow,
    },
    select: {
      id: true,
      updatedAt: true,
      occurredAt: true,
      lotCloses: {
        select: {
          quantity: true,
          commissionAllocated: true,
          lot: { select: { unitCost: true, openedAt: true } },
        },
        orderBy: { id: "asc" },
      },
    },
    orderBy: { id: "asc" },
  });
  const parts: string[] = [];
  for (const t of trades) {
    const w = warsawYmd(t.occurredAt);
    if (w < startYmd || w > endYmd) continue;
    parts.push(`${t.id}:${t.updatedAt.toISOString()}`);
    for (const c of t.lotCloses) {
      parts.push(
        `lc:${c.quantity}:${c.commissionAllocated}:${c.lot.unitCost}:${c.lot.openedAt.toISOString()}`,
      );
    }
  }
  return createHash("sha256").update(parts.join("|")).digest("hex");
}

export function cryptoPitCsv(section: CryptoPitSection): string {
  const header =
    "tradeId,warsawTradeDate,accountName,symbol,quantity,unitPrice,currency,proceeds,costBasis,realizedPnl,proceedsPln,costBasisPln,realizedPnlPln,fxAsOfYmd,rulesetVersion";
  const lines = section.sells.map((r) =>
    [
      r.tradeId,
      r.warsawTradeDate,
      csvCell(r.accountName),
      csvCell(r.symbol),
      r.quantity,
      r.unitPrice,
      r.currency,
      r.proceeds,
      r.costBasis,
      r.realizedPnl,
      r.proceedsPln,
      r.costBasisPln,
      r.realizedPnlPln,
      r.fxAsOfYmd ?? "",
      section.rulesetVersion,
    ].join(","),
  );
  return [header, ...lines].join("\n") + (lines.length ? "\n" : "");
}

function csvCell(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}
