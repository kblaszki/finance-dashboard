import { createHash } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { badRequest } from "../lib/errors";
import {
  assertFxCurrency,
  convertMajor,
  formatYmdUtc,
  type GetMidFn,
  isFxNbpCurrency,
  utcDateFromYmd,
} from "./fx";
import { minorToMajor } from "./money";
import { resolveTaxRuleset } from "./taxRuleset";

type Db = PrismaClient;

const WARSAW_TZ = "Europe/Warsaw";
const WRAPPER_TYPES = new Set(["IKE", "IKZE"]);

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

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

export type PitZgRateUsed = {
  currency: string;
  rateDate: string;
  mid: number;
};

export type PitZgRow = {
  cashTransactionId: number;
  accountId: number;
  accountName: string;
  accountType: string;
  country: string;
  occurredAt: string;
  warsawDate: string;
  amount: number;
  currency: string;
  amountPln: number;
  fxAsOfYmd: string | null;
  description: string | null;
};

export type PitZgByCountry = {
  country: string;
  amountPln: number;
  count: number;
};

export type PitZgSection = {
  taxYear: number;
  rulesetVersion: string;
  basePln: number;
  rows: PitZgRow[];
  byCountry: PitZgByCountry[];
  unassignedIncomeCount: number;
  ratesUsed: PitZgRateUsed[];
  mode: "live" | "frozen";
  stale: boolean;
  frozenAt: string | null;
};

async function amountToPln(
  amount: number,
  currency: string,
  fxAsOf: Date,
  getMid: GetMidFn,
  ratesUsed: Map<string, PitZgRateUsed>,
): Promise<{ pln: number; fxAsOfYmd: string | null }> {
  const code = assertFxCurrency(currency);
  if (code === "PLN") return { pln: amount, fxAsOfYmd: null };
  if (!isFxNbpCurrency(code)) {
    throw badRequest(`unsupported currency for PIT/ZG: ${code}`);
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
 * Aggregate foreign-source INCOME by country (PITZG-BY-COUNTRY).
 * In-scope: sourceCountry set and ≠ PL; IKE/IKZE excluded; fail-soft unassigned.
 */
export async function buildPitZgSection(input: {
  db: Db;
  userId: number;
  taxYear: number;
  getMid: GetMidFn;
  mode?: "live" | "frozen";
  stale?: boolean;
  frozenAt?: Date | null;
}): Promise<PitZgSection> {
  const ruleset = resolveTaxRuleset(input.taxYear);
  const { startYmd, endYmd } = taxYearBounds(input.taxYear);

  const txs = await input.db.cashTransaction.findMany({
    where: {
      type: "INCOME",
      transferId: null,
      assetTradeId: null,
      account: { userId: input.userId },
    },
    include: {
      account: {
        select: {
          id: true,
          name: true,
          accountType: true,
          currency: true,
        },
      },
    },
    orderBy: [{ occurredAt: "asc" }, { id: "asc" }],
  });

  const rows: PitZgRow[] = [];
  const ratesUsed = new Map<string, PitZgRateUsed>();
  let unassignedIncomeCount = 0;

  for (const tx of txs) {
    const wYmd = warsawYmd(tx.occurredAt);
    if (wYmd < startYmd || wYmd > endYmd) continue;

    if (WRAPPER_TYPES.has(tx.account.accountType)) continue;

    const country = tx.sourceCountry?.trim().toUpperCase() ?? "";
    if (!country) {
      unassignedIncomeCount += 1;
      continue;
    }
    if (country === "PL") continue;

    const amount = minorToMajor(tx.amount);
    const currency = tx.account.currency;
    const fxAsOf = ymdMinusOneCalendarDay(wYmd);
    const conv = await amountToPln(
      amount,
      currency,
      fxAsOf,
      input.getMid,
      ratesUsed,
    );

    rows.push({
      cashTransactionId: tx.id,
      accountId: tx.accountId,
      accountName: tx.account.name,
      accountType: tx.account.accountType,
      country,
      occurredAt: tx.occurredAt.toISOString(),
      warsawDate: wYmd,
      amount: round2(amount),
      currency,
      amountPln: round2(conv.pln),
      fxAsOfYmd: conv.fxAsOfYmd,
      description: tx.description,
    });
  }

  const byCountryMap = new Map<string, { amountPln: number; count: number }>();
  for (const row of rows) {
    const cur = byCountryMap.get(row.country) ?? { amountPln: 0, count: 0 };
    cur.amountPln = round2(cur.amountPln + row.amountPln);
    cur.count += 1;
    byCountryMap.set(row.country, cur);
  }
  const byCountry: PitZgByCountry[] = [...byCountryMap.entries()]
    .map(([country, v]) => ({
      country,
      amountPln: v.amountPln,
      count: v.count,
    }))
    .sort((a, b) => a.country.localeCompare(b.country));

  const basePln = round2(rows.reduce((s, r) => s + r.amountPln, 0));

  return {
    taxYear: input.taxYear,
    rulesetVersion: ruleset.rulesetVersion,
    basePln,
    rows,
    byCountry,
    unassignedIncomeCount,
    ratesUsed: [...ratesUsed.values()],
    mode: input.mode ?? "live",
    stale: input.stale ?? false,
    frozenAt: input.frozenAt ? input.frozenAt.toISOString() : null,
  };
}

/** Hash of year-scoped foreign INCOME inputs (no updatedAt on cash rows). */
export async function hashPitZgInputs(
  db: Db,
  userId: number,
  taxYear: number,
): Promise<string> {
  const { startYmd, endYmd } = taxYearBounds(taxYear);
  const txs = await db.cashTransaction.findMany({
    where: {
      type: "INCOME",
      transferId: null,
      assetTradeId: null,
      account: { userId },
    },
    select: {
      id: true,
      amount: true,
      sourceCountry: true,
      occurredAt: true,
      createdAt: true,
      account: { select: { accountType: true } },
    },
    orderBy: { id: "asc" },
  });
  const parts: string[] = [];
  for (const tx of txs) {
    const wYmd = warsawYmd(tx.occurredAt);
    if (wYmd < startYmd || wYmd > endYmd) continue;
    if (WRAPPER_TYPES.has(tx.account.accountType)) continue;
    const country = tx.sourceCountry?.trim().toUpperCase() ?? "";
    parts.push(
      `${tx.id}:${tx.amount}:${country}:${tx.occurredAt.toISOString()}:${tx.createdAt.toISOString()}`,
    );
  }
  return createHash("sha256").update(parts.join("|")).digest("hex");
}

export function pitZgCsv(section: PitZgSection): string {
  const header =
    "cashTransactionId,country,warsawDate,accountName,accountType,amount,currency,amountPln,fxAsOfYmd,description";
  const lines = section.rows.map((r) => {
    const desc = (r.description ?? "").replace(/"/g, '""');
    return [
      r.cashTransactionId,
      r.country,
      r.warsawDate,
      csvCell(r.accountName),
      r.accountType,
      r.amount,
      r.currency,
      r.amountPln,
      r.fxAsOfYmd ?? "",
      `"${desc}"`,
    ].join(",");
  });
  return [header, ...lines].join("\n") + (lines.length ? "\n" : "");
}

function csvCell(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}
