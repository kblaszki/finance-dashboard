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

export type RentalTaxMethod = "RYCZALT" | "SKALA";

export function parseRentalTaxMethod(
  value: unknown,
): RentalTaxMethod | null {
  if (value === undefined || value === null || value === "") return null;
  const v = String(value).trim().toUpperCase();
  if (v === "RYCZALT" || v === "SKALA") return v;
  throw badRequest("rentalTaxMethod must be RYCZALT, SKALA, or null");
}

export type RentalByAccount = {
  accountId: number;
  accountName: string;
  method: RentalTaxMethod | null;
  incomePln: number;
  expensePln: number;
  netPln: number;
  incomeCount: number;
  expenseCount: number;
};

export type RentalSection = {
  taxYear: number;
  incomePln: number;
  expensePln: number;
  netPln: number;
  byAccount: RentalByAccount[];
  ratesUsed: Array<{ currency: string; rateDate: string; mid: number }>;
  note: string;
};

type RateUsed = { currency: string; rateDate: string; mid: number };

async function amountToPln(
  amount: number,
  currency: string,
  fxAsOf: Date,
  getMid: GetMidFn,
  ratesUsed: Map<string, RateUsed>,
): Promise<number> {
  const code = assertFxCurrency(currency);
  if (code === "PLN") return amount;
  if (!isFxNbpCurrency(code)) {
    throw badRequest(`unsupported currency for rental helper: ${code}`);
  }
  const mid = await getMid(code, fxAsOf);
  const ymd = formatYmdUtc(fxAsOf);
  ratesUsed.set(`${code}:${ymd}`, {
    currency: code,
    rateDate: ymd,
    mid: mid.toNumber(),
  });
  return convertMajor({
    amount,
    from: code,
    to: "PLN",
    asOf: fxAsOf,
    getMid,
  });
}

/**
 * Aggregate REAL_ESTATE cash INCOME/EXPENSE for the tax year (FR-026 lean).
 */
export async function buildRentalSection(input: {
  db: Db;
  userId: number;
  taxYear: number;
  getMid: GetMidFn;
}): Promise<RentalSection> {
  const { startYmd, endYmd } = taxYearBounds(input.taxYear);
  const accounts = await input.db.account.findMany({
    where: { userId: input.userId, accountType: "REAL_ESTATE" },
    select: {
      id: true,
      name: true,
      currency: true,
      rentalTaxMethod: true,
    },
    orderBy: { id: "asc" },
  });

  const ratesUsed = new Map<string, RateUsed>();
  const byAccount: RentalByAccount[] = [];
  let incomePln = 0;
  let expensePln = 0;

  for (const account of accounts) {
    const txs = await input.db.cashTransaction.findMany({
      where: {
        accountId: account.id,
        transferId: null,
        assetTradeId: null,
        type: { in: ["INCOME", "EXPENSE"] },
      },
      orderBy: [{ occurredAt: "asc" }, { id: "asc" }],
    });

    let acctIncome = 0;
    let acctExpense = 0;
    let incomeCount = 0;
    let expenseCount = 0;

    for (const tx of txs) {
      const wYmd = warsawYmd(tx.occurredAt);
      if (wYmd < startYmd || wYmd > endYmd) continue;
      const fxAsOf = ymdMinusOneCalendarDay(wYmd);
      const pln = await amountToPln(
        minorToMajor(tx.amount),
        account.currency,
        fxAsOf,
        input.getMid,
        ratesUsed,
      );
      if (tx.type === "INCOME") {
        acctIncome = round2(acctIncome + pln);
        incomeCount += 1;
      } else {
        acctExpense = round2(acctExpense + pln);
        expenseCount += 1;
      }
    }

    const method =
      account.rentalTaxMethod === "RYCZALT" ||
      account.rentalTaxMethod === "SKALA"
        ? account.rentalTaxMethod
        : null;

    byAccount.push({
      accountId: account.id,
      accountName: account.name,
      method,
      incomePln: acctIncome,
      expensePln: acctExpense,
      netPln: round2(acctIncome - acctExpense),
      incomeCount,
      expenseCount,
    });
    incomePln = round2(incomePln + acctIncome);
    expensePln = round2(expensePln + acctExpense);
  }

  const methods = [
    ...new Set(byAccount.map((a) => a.method).filter(Boolean)),
  ];
  const note =
    methods.length === 0
      ? "Set rentalTaxMethod on REAL_ESTATE accounts (RYCZALT or SKALA). Helper aggregates cash only — not a full PIT-36."
      : `Tax method note: ${methods.join(", ")}. Cash-ledger lean helper — verify against your chosen regime.`;

  return {
    taxYear: input.taxYear,
    incomePln,
    expensePln,
    netPln: round2(incomePln - expensePln),
    byAccount,
    ratesUsed: [...ratesUsed.values()],
    note,
  };
}

export function rentalCsv(section: RentalSection): string {
  const header =
    "accountId,accountName,method,incomePln,expensePln,netPln,incomeCount,expenseCount";
  const lines = section.byAccount.map((a) =>
    [
      a.accountId,
      csvCell(a.accountName),
      a.method ?? "",
      a.incomePln,
      a.expensePln,
      a.netPln,
      a.incomeCount,
      a.expenseCount,
    ].join(","),
  );
  return [header, ...lines].join("\n") + (lines.length ? "\n" : "");
}

function csvCell(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}
