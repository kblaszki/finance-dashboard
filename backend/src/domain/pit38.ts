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
import {
  belkaInputParts,
  buildBelkaSection,
  type BelkaSection,
} from "./belka";
import {
  buildDerivativesNotice,
  type DerivativesNotice,
} from "./derivativesNotice";
import {
  applyCarryforwardToGain,
  type CarryforwardApplication,
  type CarryforwardRow,
} from "./taxLossCarryforward";
import { resolveTaxRuleset, TAX_DISCLAIMER } from "./taxRuleset";

type Db = PrismaClient;

const WARSAW_TZ = "Europe/Warsaw";
const WRAPPER_TYPES = new Set(["IKE", "IKZE"]);

/** Europe/Warsaw calendar YYYY-MM-DD for an instant (rule PIT38-YEAR / TRADE-DATE). */
export function warsawYmd(instant: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: WARSAW_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

/** Calendar day before `ymd` (YYYY-MM-DD), as UTC midnight Date for FX lookup. */
export function ymdMinusOneCalendarDay(ymd: string): Date {
  const base = utcDateFromYmd(ymd);
  const prev = new Date(base);
  prev.setUTCDate(prev.getUTCDate() - 1);
  return prev;
}

export function taxYearBoundsWarsaw(taxYear: number): {
  startYmd: string;
  endYmd: string;
} {
  return {
    startYmd: `${taxYear}-01-01`,
    endYmd: `${taxYear}-12-31`,
  };
}

export type Pit38SellRow = {
  tradeId: number;
  accountId: number;
  accountName: string;
  accountType: string;
  instrumentId: number;
  symbol: string;
  name: string;
  occurredAt: string;
  settlementDate: string | null;
  warsawTradeDate: string;
  quantity: number;
  unitPrice: number;
  commission: number;
  currency: string;
  proceeds: number;
  costBasis: number;
  sellCommission: number;
  realizedPnl: number;
  proceedsPln: number;
  costBasisPln: number;
  sellCommissionPln: number;
  realizedPnlPln: number;
  lotCloseCount: number;
  fxAsOfYmd: string | null;
  fxMid: number | null;
};

export type Pit38Exclusion = {
  tradeId: number;
  accountId: number;
  accountName: string;
  accountType: string;
  reason: string;
  warsawTradeDate: string;
  symbol: string;
  realizedPnl: number;
  currency: string;
};

export type Pit38Totals = {
  proceedsPln: number;
  costBasisPln: number;
  sellCommissionPln: number;
  realizedPnlPln: number;
  taxableGainPln: number;
  carryforwardAppliedPln: number;
  taxDuePln: number;
};

export type Pit38RateUsed = {
  currency: string;
  rateDate: string;
  mid: number;
};

export type Pit38Report = {
  taxYear: number;
  rulesetVersion: string;
  disclaimer: string;
  mode: "live" | "frozen";
  stale: boolean;
  frozenAt: string | null;
  totals: Pit38Totals;
  sells: Pit38SellRow[];
  exclusions: Pit38Exclusion[];
  ratesUsed: Pit38RateUsed[];
  carryforwardApplications: CarryforwardApplication[];
  belka: BelkaSection;
  /** Informational only (FR-025); does not change taxable totals. */
  derivativesNotice: DerivativesNotice;
};

/** FX calendar day: settlement when set, else trade occurredAt (FX-DATE-SETTLEMENT). */
export function fxWarsawYmd(occurredAt: Date, settlementDate: Date | null): string {
  return warsawYmd(settlementDate ?? occurredAt);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function decimalNum(d: Prisma.Decimal | number | string): number {
  return new Prisma.Decimal(d).toNumber();
}

async function toPln(
  amount: number,
  currency: string,
  fxAsOf: Date,
  getMid: GetMidFn,
  ratesUsed: Map<string, Pit38RateUsed>,
): Promise<{ pln: number; fxAsOfYmd: string | null; fxMid: number | null }> {
  const code = assertFxCurrency(currency);
  if (code === "PLN") {
    return { pln: amount, fxAsOfYmd: null, fxMid: null };
  }
  if (!isFxNbpCurrency(code)) {
    throw badRequest(`unsupported trade currency for PIT-38: ${code}`);
  }
  const mid = await getMid(code, fxAsOf);
  const ymd = formatYmdUtc(fxAsOf);
  // getMidOnOrBefore returns mid for some rateDate ≤ asOf; record asOf used for lookup key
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
  return { pln, fxAsOfYmd: ymd, fxMid: mid.toNumber() };
}

type SellTradeRow = {
  id: number;
  accountId: number;
  instrumentId: number;
  quantity: Prisma.Decimal;
  unitPrice: Prisma.Decimal;
  commission: Prisma.Decimal;
  currency: string;
  occurredAt: Date;
  settlementDate: Date | null;
  updatedAt: Date;
  account: { id: number; name: string; accountType: string; userId: number };
  instrument: {
    id: number;
    symbol: string;
    name: string;
    assetClass: string;
  };
  lotCloses: Array<{
    quantity: Prisma.Decimal;
    commissionAllocated: Prisma.Decimal;
    lot: { unitCost: Prisma.Decimal };
  }>;
};

function allocationsFromCloses(
  closes: SellTradeRow["lotCloses"],
): CloseAllocation[] {
  return closes.map((c) => ({
    lotId: 0,
    quantity: new Prisma.Decimal(c.quantity),
    unitCost: new Prisma.Decimal(c.lot.unitCost),
    commissionOpenShare: new Prisma.Decimal(c.commissionAllocated),
  }));
}

/**
 * Build live PIT-38 report for a user and calendar tax year.
 * Fail-closed when a required NBP mid is missing (propagates from getMid).
 */
export async function buildPit38Report(input: {
  db: Db;
  userId: number;
  taxYear: number;
  getMid: GetMidFn;
  mode?: "live" | "frozen";
  stale?: boolean;
  frozenAt?: Date | null;
}): Promise<Pit38Report> {
  const ruleset = resolveTaxRuleset(input.taxYear);
  const { startYmd, endYmd } = taxYearBoundsWarsaw(input.taxYear);

  const trades = await input.db.assetTrade.findMany({
    where: {
      side: "SELL",
      account: { userId: input.userId },
    },
    include: {
      account: {
        select: { id: true, name: true, accountType: true, userId: true },
      },
      instrument: {
        select: { id: true, symbol: true, name: true, assetClass: true },
      },
      lotCloses: {
        include: { lot: { select: { unitCost: true } } },
      },
    },
    orderBy: [{ occurredAt: "asc" }, { id: "asc" }],
  });

  const sells: Pit38SellRow[] = [];
  const exclusions: Pit38Exclusion[] = [];
  const ratesUsed = new Map<string, Pit38RateUsed>();

  for (const trade of trades as SellTradeRow[]) {
    const wYmd = warsawYmd(trade.occurredAt);
    if (wYmd < startYmd || wYmd > endYmd) continue;

    const allocs = allocationsFromCloses(trade.lotCloses);
    const qty = new Prisma.Decimal(trade.quantity);
    const unitPrice = new Prisma.Decimal(trade.unitPrice);
    const sellCommission = new Prisma.Decimal(trade.commission);
    const proceeds = qty.mul(unitPrice);
    const cost = allocs.reduce(
      (sum, a) => sum.add(a.quantity.mul(a.unitCost)).add(a.commissionOpenShare),
      new Prisma.Decimal(0),
    );
    const pnl = realizedPnl(allocs, unitPrice, sellCommission);

    if (WRAPPER_TYPES.has(trade.account.accountType)) {
      exclusions.push({
        tradeId: trade.id,
        accountId: trade.accountId,
        accountName: trade.account.name,
        accountType: trade.account.accountType,
        reason: "WRAPPER-EXCLUDE: IKE/IKZE sells are outside PIT-38 until withdrawal",
        warsawTradeDate: wYmd,
        symbol: trade.instrument.symbol,
        realizedPnl: round2(pnl.toNumber()),
        currency: trade.currency,
      });
      continue;
    }

    // CRYPTO sells are reported under FR-043 crypto PIT, not PIT-38.
    if (trade.account.accountType === "CRYPTO") continue;

    if (trade.account.accountType !== "BROKERAGE") {
      exclusions.push({
        tradeId: trade.id,
        accountId: trade.accountId,
        accountName: trade.account.name,
        accountType: trade.account.accountType,
        reason: `excluded accountType ${trade.account.accountType} (Phase 1 taxable = BROKERAGE only)`,
        warsawTradeDate: wYmd,
        symbol: trade.instrument.symbol,
        realizedPnl: round2(pnl.toNumber()),
        currency: trade.currency,
      });
      continue;
    }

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
    const feeConv = await toPln(
      sellCommission.toNumber(),
      trade.currency,
      fxAsOf,
      input.getMid,
      ratesUsed,
    );
    const pnlPln = round2(
      proceedsConv.pln - costConv.pln - feeConv.pln,
    );

    sells.push({
      tradeId: trade.id,
      accountId: trade.accountId,
      accountName: trade.account.name,
      accountType: trade.account.accountType,
      instrumentId: trade.instrumentId,
      symbol: trade.instrument.symbol,
      name: trade.instrument.name,
      occurredAt: trade.occurredAt.toISOString(),
      settlementDate: trade.settlementDate
        ? trade.settlementDate.toISOString()
        : null,
      warsawTradeDate: wYmd,
      quantity: decimalNum(trade.quantity),
      unitPrice: decimalNum(trade.unitPrice),
      commission: decimalNum(trade.commission),
      currency: trade.currency,
      proceeds: round2(proceeds.toNumber()),
      costBasis: round2(cost.toNumber()),
      sellCommission: round2(sellCommission.toNumber()),
      realizedPnl: round2(pnl.toNumber()),
      proceedsPln: round2(proceedsConv.pln),
      costBasisPln: round2(costConv.pln),
      sellCommissionPln: round2(feeConv.pln),
      realizedPnlPln: pnlPln,
      lotCloseCount: trade.lotCloses.length,
      fxAsOfYmd: proceedsConv.fxAsOfYmd,
      fxMid: proceedsConv.fxMid,
    });
  }

  const realizedSum = round2(sells.reduce((s, r) => s + r.realizedPnlPln, 0));

  const cfRows = await input.db.taxLossCarryforward.findMany({
    where: { userId: input.userId },
    orderBy: [{ originYear: "asc" }, { id: "asc" }],
  });
  const carryRows: CarryforwardRow[] = cfRows.map((r) => ({
    id: r.id,
    originYear: r.originYear,
    originalAmountPln: Number(r.originalAmountPln),
    remainingAmountPln: Number(r.remainingAmountPln),
  }));
  const cf =
    realizedSum > 0
      ? applyCarryforwardToGain({
          gainPln: realizedSum,
          taxYear: input.taxYear,
          rows: carryRows,
        })
      : {
          appliedPln: 0,
          applications: [] as CarryforwardApplication[],
          updatedRemaining: [],
        };

  const taxableGainPln = round2(Math.max(0, realizedSum - cf.appliedPln));
  const taxDuePln = round2(taxableGainPln * ruleset.pit38Rate);

  const totals: Pit38Totals = {
    proceedsPln: round2(sells.reduce((s, r) => s + r.proceedsPln, 0)),
    costBasisPln: round2(sells.reduce((s, r) => s + r.costBasisPln, 0)),
    sellCommissionPln: round2(
      sells.reduce((s, r) => s + r.sellCommissionPln, 0),
    ),
    realizedPnlPln: realizedSum,
    taxableGainPln,
    carryforwardAppliedPln: cf.appliedPln,
    taxDuePln,
  };

  const belka = await buildBelkaSection({
    db: input.db,
    userId: input.userId,
    taxYear: input.taxYear,
    getMid: input.getMid,
  });

  const holdingInstruments = await input.db.holding.findMany({
    where: {
      quantity: { gt: 0 },
      account: { userId: input.userId, accountType: "BROKERAGE" },
    },
    select: {
      instrument: {
        select: { id: true, symbol: true, name: true, assetClass: true },
      },
    },
  });
  const noticeCandidates = [
    ...trades.map((t) => ({
      id: t.instrument.id,
      symbol: t.instrument.symbol,
      name: t.instrument.name,
      assetClass: t.instrument.assetClass,
    })),
    ...holdingInstruments.map((h) => h.instrument),
  ];
  const derivativesNotice = buildDerivativesNotice(noticeCandidates);

  const ratesMerged = new Map<string, Pit38RateUsed>();
  for (const r of ratesUsed.values()) {
    ratesMerged.set(`${r.currency}:${r.rateDate}`, r);
  }
  for (const r of belka.ratesUsed) {
    ratesMerged.set(`${r.currency}:${r.rateDate}`, r);
  }

  return {
    taxYear: input.taxYear,
    rulesetVersion: ruleset.rulesetVersion,
    disclaimer: TAX_DISCLAIMER,
    mode: input.mode ?? "live",
    stale: input.stale ?? false,
    frozenAt: input.frozenAt ? input.frozenAt.toISOString() : null,
    totals,
    sells,
    exclusions,
    ratesUsed: [...ratesMerged.values()],
    carryforwardApplications: cf.applications,
    belka: {
      ...belka,
      // Avoid duplicating FX rows on the nested section vs top-level ratesUsed.
      ratesUsed: belka.ratesUsed,
    },
    derivativesNotice,
  };
}

/** Stable hash of in-scope SELL trades + Belka cash inputs (rule SNAPSHOT). */
export async function hashPit38Inputs(
  db: Db,
  userId: number,
  taxYear: number,
): Promise<string> {
  const { startYmd, endYmd } = taxYearBoundsWarsaw(taxYear);
  const trades = await db.assetTrade.findMany({
    where: {
      side: "SELL",
      account: { userId },
    },
    select: {
      id: true,
      updatedAt: true,
      occurredAt: true,
      account: { select: { accountType: true } },
    },
    orderBy: { id: "asc" },
  });
  const parts: string[] = [];
  for (const t of trades) {
    const w = warsawYmd(t.occurredAt);
    if (w < startYmd || w > endYmd) continue;
    if (t.account.accountType !== "BROKERAGE") continue;
    parts.push(`${t.id}:${t.updatedAt.toISOString()}`);
  }
  parts.push(...(await belkaInputParts(db, userId, taxYear)));
  return createHash("sha256").update(parts.join("|")).digest("hex");
}

export function pit38Csv(report: Pit38Report): string {
  const header = [
    "tradeId",
    "warsawTradeDate",
    "settlementDate",
    "accountName",
    "symbol",
    "quantity",
    "unitPrice",
    "currency",
    "proceeds",
    "costBasis",
    "sellCommission",
    "realizedPnl",
    "proceedsPln",
    "costBasisPln",
    "sellCommissionPln",
    "realizedPnlPln",
    "fxAsOfYmd",
    "lotCloseCount",
    "rulesetVersion",
  ].join(",");
  const lines = report.sells.map((r) =>
    [
      r.tradeId,
      r.warsawTradeDate,
      r.settlementDate ?? "",
      csvEscape(r.accountName),
      csvEscape(r.symbol),
      r.quantity,
      r.unitPrice,
      r.currency,
      r.proceeds,
      r.costBasis,
      r.sellCommission,
      r.realizedPnl,
      r.proceedsPln,
      r.costBasisPln,
      r.sellCommissionPln,
      r.realizedPnlPln,
      r.fxAsOfYmd ?? "",
      r.lotCloseCount,
      report.rulesetVersion,
    ].join(","),
  );
  return [header, ...lines].join("\n") + "\n";
}

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export type { GetMidFn };
