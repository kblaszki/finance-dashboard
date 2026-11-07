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

export type BelkaRateUsed = {
  currency: string;
  rateDate: string;
  mid: number;
};

export type BelkaRow = {
  cashTransactionId: number;
  accountId: number;
  accountName: string;
  accountType: string;
  categoryId: number;
  categoryName: string;
  occurredAt: string;
  warsawDate: string;
  amount: number;
  currency: string;
  amountPln: number;
  fxAsOfYmd: string | null;
};

export type BelkaExclusion = {
  cashTransactionId: number;
  accountId: number;
  accountName: string;
  accountType: string;
  reason: string;
  warsawDate: string;
  amount: number;
  currency: string;
};

export type BelkaSection = {
  basePln: number;
  taxDuePln: number;
  rows: BelkaRow[];
  exclusions: BelkaExclusion[];
  ratesUsed: BelkaRateUsed[];
  categoryIds: number[];
};

export async function listBelkaCategoryIds(
  db: Db,
  userId: number,
): Promise<number[]> {
  const rows = await db.taxBelkaCategory.findMany({
    where: { userId },
    orderBy: { categoryId: "asc" },
    select: { categoryId: true },
  });
  return rows.map((r) => r.categoryId);
}

export async function listBelkaCategories(
  db: Db,
  userId: number,
): Promise<Array<{ categoryId: number; name: string; ledgerType: string }>> {
  const rows = await db.taxBelkaCategory.findMany({
    where: { userId },
    orderBy: { categoryId: "asc" },
    include: {
      category: { select: { id: true, name: true, ledgerType: true } },
    },
  });
  return rows.map((r) => ({
    categoryId: r.category.id,
    name: r.category.name,
    ledgerType: r.category.ledgerType,
  }));
}

/** Replace-all Belka category mapping. Empty array clears. */
export async function setBelkaCategories(
  db: Db,
  userId: number,
  categoryIds: number[],
): Promise<number[]> {
  const unique = [...new Set(categoryIds.map((id) => Number(id)))];
  for (const id of unique) {
    if (!Number.isInteger(id) || id < 1) {
      throw badRequest("categoryIds must be positive integers");
    }
  }
  if (unique.length > 0) {
    const cats = await db.category.findMany({
      where: { userId, id: { in: unique } },
      select: { id: true, ledgerType: true },
    });
    if (cats.length !== unique.length) {
      throw badRequest("all categoryIds must be owned categories");
    }
    for (const c of cats) {
      if (c.ledgerType !== "INCOME") {
        throw badRequest("Belka categories must have ledgerType INCOME");
      }
    }
  }

  await db.$transaction(async (tx) => {
    await tx.taxBelkaCategory.deleteMany({ where: { userId } });
    if (unique.length > 0) {
      await tx.taxBelkaCategory.createMany({
        data: unique.map((categoryId) => ({ userId, categoryId })),
      });
    }
  });
  return listBelkaCategoryIds(db, userId);
}

export function parseBelkaCategoryIdsBody(body: unknown): number[] {
  if (body == null || typeof body !== "object") {
    throw badRequest("body must be an object");
  }
  const raw = (body as { categoryIds?: unknown }).categoryIds;
  if (!Array.isArray(raw)) {
    throw badRequest("categoryIds must be an array");
  }
  return raw.map((v) => {
    const n = Number(v);
    if (!Number.isInteger(n) || n < 1) {
      throw badRequest("categoryIds must be positive integers");
    }
    return n;
  });
}

async function amountToPln(
  amount: number,
  currency: string,
  fxAsOf: Date,
  getMid: GetMidFn,
  ratesUsed: Map<string, BelkaRateUsed>,
): Promise<{ pln: number; fxAsOfYmd: string | null }> {
  const code = assertFxCurrency(currency);
  if (code === "PLN") return { pln: amount, fxAsOfYmd: null };
  if (!isFxNbpCurrency(code)) {
    throw badRequest(`unsupported currency for Belka: ${code}`);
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
 * Build Belka section from mapped INCOME cash rows (BELKA-SOURCE-LEDGER).
 * Does not use bondValuation.belkaEstimate.
 */
export async function buildBelkaSection(input: {
  db: Db;
  userId: number;
  taxYear: number;
  getMid: GetMidFn;
}): Promise<BelkaSection> {
  const ruleset = resolveTaxRuleset(input.taxYear);
  const { startYmd, endYmd } = taxYearBounds(input.taxYear);
  const categoryIds = await listBelkaCategoryIds(input.db, input.userId);
  const mapped = new Set(categoryIds);

  if (mapped.size === 0) {
    return {
      basePln: 0,
      taxDuePln: 0,
      rows: [],
      exclusions: [],
      ratesUsed: [],
      categoryIds: [],
    };
  }

  const txs = await input.db.cashTransaction.findMany({
    where: {
      type: "INCOME",
      categoryId: { in: [...mapped] },
      account: { userId: input.userId },
    },
    include: {
      account: {
        select: {
          id: true,
          name: true,
          accountType: true,
          currency: true,
          userId: true,
        },
      },
      category: { select: { id: true, name: true } },
    },
    orderBy: [{ occurredAt: "asc" }, { id: "asc" }],
  });

  const rows: BelkaRow[] = [];
  const exclusions: BelkaExclusion[] = [];
  const ratesUsed = new Map<string, BelkaRateUsed>();

  for (const tx of txs) {
    const wYmd = warsawYmd(tx.occurredAt);
    if (wYmd < startYmd || wYmd > endYmd) continue;

    const amount = minorToMajor(tx.amount);
    const currency = tx.account.currency;

    if (WRAPPER_TYPES.has(tx.account.accountType)) {
      exclusions.push({
        cashTransactionId: tx.id,
        accountId: tx.accountId,
        accountName: tx.account.name,
        accountType: tx.account.accountType,
        reason: "BELKA-WRAPPER-EXCLUDE: IKE/IKZE income outside Belka helper",
        warsawDate: wYmd,
        amount: round2(amount),
        currency,
      });
      continue;
    }

    if (tx.category == null || tx.categoryId == null) continue;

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
      categoryId: tx.category.id,
      categoryName: tx.category.name,
      occurredAt: tx.occurredAt.toISOString(),
      warsawDate: wYmd,
      amount: round2(amount),
      currency,
      amountPln: round2(conv.pln),
      fxAsOfYmd: conv.fxAsOfYmd,
    });
  }

  const basePln = round2(rows.reduce((s, r) => s + r.amountPln, 0));
  const taxDuePln = round2(basePln * ruleset.belkaRate);

  return {
    basePln,
    taxDuePln,
    rows,
    exclusions,
    ratesUsed: [...ratesUsed.values()],
    categoryIds,
  };
}

export function belkaCsv(section: BelkaSection, rulesetVersion: string): string {
  const header = [
    "cashTransactionId",
    "warsawDate",
    "accountName",
    "categoryName",
    "amount",
    "currency",
    "amountPln",
    "fxAsOfYmd",
    "rulesetVersion",
  ].join(",");
  const lines = section.rows.map((r) =>
    [
      r.cashTransactionId,
      r.warsawDate,
      csvEscape(r.accountName),
      csvEscape(r.categoryName),
      r.amount,
      r.currency,
      r.amountPln,
      r.fxAsOfYmd ?? "",
      rulesetVersion,
    ].join(","),
  );
  return [header, ...lines].join("\n") + "\n";
}

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

/** Fingerprint parts for Belka inputs in tax-year snapshot hash. */
export async function belkaInputParts(
  db: Db,
  userId: number,
  taxYear: number,
): Promise<string[]> {
  const { startYmd, endYmd } = taxYearBounds(taxYear);
  const categoryIds = await listBelkaCategoryIds(db, userId);
  const parts = [`belkaCats:${categoryIds.slice().sort((a, b) => a - b).join(",")}`];
  if (categoryIds.length === 0) return parts;

  const txs = await db.cashTransaction.findMany({
    where: {
      type: "INCOME",
      categoryId: { in: categoryIds },
      account: { userId },
    },
    select: {
      id: true,
      amount: true,
      occurredAt: true,
      categoryId: true,
      createdAt: true,
      account: { select: { accountType: true } },
    },
    orderBy: { id: "asc" },
  });
  for (const tx of txs) {
    const w = warsawYmd(tx.occurredAt);
    if (w < startYmd || w > endYmd) continue;
    if (WRAPPER_TYPES.has(tx.account.accountType)) continue;
    parts.push(
      `belka:${tx.id}:${tx.occurredAt.toISOString()}:${tx.amount}:${tx.categoryId}:${tx.createdAt.toISOString()}`,
    );
  }
  return parts;
}
