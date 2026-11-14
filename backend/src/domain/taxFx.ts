import { Prisma } from "@prisma/client";
import { badRequest } from "../lib/errors";
import {
  assertFxCurrency,
  convertMajor,
  formatYmdUtc,
  type GetMidFn,
  isFxNbpCurrency,
} from "./fx";
import { warsawYmd, ymdMinusOneCalendarDay } from "./taxCalendar";

export type TaxFxRateUsed = {
  currency: string;
  rateDate: string;
  mid: number;
};

/**
 * Convert a foreign amount to PLN at NBP mid for D-1 of the given Warsaw YMD.
 * PLN is identity. Missing mid fails closed via getMid.
 */
export async function amountToPlnAtFxYmd(input: {
  amount: number;
  currency: string;
  /** Europe/Warsaw calendar day whose D-1 is the FX lookup as-of. */
  fxWarsawYmd: string;
  getMid: GetMidFn;
  ratesUsed?: Map<string, TaxFxRateUsed>;
}): Promise<{ pln: number; fxAsOfYmd: string | null; fxMid: number | null }> {
  if (!Number.isFinite(input.amount)) {
    throw badRequest("amount must be a valid number");
  }
  const code = assertFxCurrency(input.currency);
  if (code === "PLN") {
    return { pln: input.amount, fxAsOfYmd: null, fxMid: null };
  }
  if (!isFxNbpCurrency(code)) {
    throw badRequest(`unsupported FX currency: ${code}`);
  }
  const fxAsOf = ymdMinusOneCalendarDay(input.fxWarsawYmd);
  const mid = await input.getMid(code, fxAsOf);
  const ymd = formatYmdUtc(fxAsOf);
  if (input.ratesUsed) {
    const key = `${code}:${ymd}`;
    if (!input.ratesUsed.has(key)) {
      input.ratesUsed.set(key, {
        currency: code,
        rateDate: ymd,
        mid: mid.toNumber(),
      });
    }
  }
  const pln = await convertMajor({
    amount: input.amount,
    from: code,
    to: "PLN",
    asOf: fxAsOf,
    getMid: input.getMid,
  });
  return { pln, fxAsOfYmd: ymd, fxMid: mid.toNumber() };
}

/**
 * Cost basis → PLN using each lot slice's acquisition Warsaw date (rule FX-NBP-D-1 / COST).
 * Proceeds and sell fees use the disposal FX Warsaw date separately.
 */
export async function costSlicesToPln(input: {
  currency: string;
  slices: Array<{
    amountMajor: number;
    openedAt: Date;
  }>;
  getMid: GetMidFn;
  ratesUsed?: Map<string, TaxFxRateUsed>;
}): Promise<number> {
  let total = new Prisma.Decimal(0);
  for (const slice of input.slices) {
    if (slice.amountMajor === 0) continue;
    const conv = await amountToPlnAtFxYmd({
      amount: slice.amountMajor,
      currency: input.currency,
      fxWarsawYmd: warsawYmd(slice.openedAt),
      getMid: input.getMid,
      ...(input.ratesUsed != null ? { ratesUsed: input.ratesUsed } : {}),
    });
    total = total.add(conv.pln);
  }
  return total.toNumber();
}
