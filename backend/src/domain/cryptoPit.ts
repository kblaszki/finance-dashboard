import { createHash } from "node:crypto";
import { Prisma, type PrismaClient } from "@prisma/client";
import { badRequest } from "../lib/errors";
import {
  assertFxCurrency,
  convertMajor,
  formatYmdUtc,
  type GetMidFn,
  isFxNbpCurrency,
  utcDateFromYmd,
} from "./fx";
import { realizedPnl, type CloseAllocation } from "./lots";
import { fxWarsawYmd } from "./pit38";
import { resolveTaxRuleset, TAX_DISCLAIMER } from "./taxRuleset";

type Db = PrismaClient;

const WARSAW_TZ = "Europe/Warsaw";

function warsawYmd(instant: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: WARSAW_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

function taxYearBounds(taxYear: number): { startYmd: string; endYmd: string } {
  return { startYmd: `${taxYear}-01-01`, endYmd: `${taxYear}-12-31` };
}

function ymdMinusOneCalendarDay(ymd: string): Date {
  const base = utcDateFromYmd(ymd);
  const prev = new Date(base);
  prev.setUTCDate(prev.getUTCDate() - 1);
  return prev;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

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

async function toPln(
  amount: number,
  currency: string,
  fxAsOf: Date,
  getMid: GetMidFn,
  ratesUsed: Map<string, RateUsed>,
): Promise<{ pln: number; fxAsOfYmd: string | null }> {
  const code = assertFxCurrency(currency);
  if (code === "PLN") return { pln: amount, fxAsOfYmd: null };
  if (!isFxNbpCurrency(code)) {
    throw badRequest(`unsupported currency for crypto PIT: ${code}`);
  }
  const mid = await getMid(code, fxAsOf);
  const ymd = formatYmdUtc(fxAsOf);
  ratesUsed.set(`${code}:${ymd}`, {
    currency: code,
    rateDate: ymd,
    mid: mid.toNumber(),
  });
  const pln = await convertMajor({
    amount,
    from: code,
    to: "PLN",
    asOf: fxAsOf,
    getMid,
  });
  return { pln, fxAsOfYmd: ymd };
}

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
  const { startYmd, endYmd } = taxYearBounds(input.taxYear);

  const trades = await input.db.assetTrade.findMany({
    where: {
      side: "SELL",
      account: { userId: input.userId, accountType: "CRYPTO" },
    },
    include: {
      account: { select: { id: true, name: true, accountType: true } },
      instrument: { select: { id: true, symbol: true, name: true } },
      lotCloses: {
        include: { lot: { select: { unitCost: true } } },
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
    const fxAsOf = ymdMinusOneCalendarDay(fxYmd);
    const proceedsConv = await toPln(
      proceeds.toNumber(),
      trade.currency,
      fxAsOf,
      input.getMid,
      ratesUsed,
    );
    const costConv = await toPln(
      cost.toNumber(),
      trade.currency,
      fxAsOf,
      input.getMid,
      ratesUsed,
    );
    const pnlConv = await toPln(
      pnl.toNumber(),
      trade.currency,
      fxAsOf,
      input.getMid,
      ratesUsed,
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
      costBasisPln: round2(costConv.pln),
      realizedPnlPln: round2(pnlConv.pln),
      fxAsOfYmd: proceedsConv.fxAsOfYmd,
    });
  }

  const basePln = round2(sells.reduce((s, r) => s + r.realizedPnlPln, 0));
  const taxDuePln = round2(Math.max(0, basePln) * ruleset.pit38Rate);

  return {
    taxYear: input.taxYear,
    rulesetVersion: ruleset.rulesetVersion,
    disclaimer: `${TAX_DISCLAIMER} Crypto scale helper (FR-043 lean) — separate from PIT-38 securities.`,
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
  const { startYmd, endYmd } = taxYearBounds(taxYear);
  const trades = await db.assetTrade.findMany({
    where: {
      side: "SELL",
      account: { userId, accountType: "CRYPTO" },
    },
    select: { id: true, updatedAt: true, occurredAt: true },
    orderBy: { id: "asc" },
  });
  const parts: string[] = [];
  for (const t of trades) {
    const w = warsawYmd(t.occurredAt);
    if (w < startYmd || w > endYmd) continue;
    parts.push(`${t.id}:${t.updatedAt.toISOString()}`);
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
