import { Prisma } from "@prisma/client";
import { badRequest } from "../lib/errors";
import { parseMoneyDecimal } from "./money";

export const LOSS_CF_WINDOW_YEARS = 5;
export const LOSS_CF_MAX_FRACTION_PER_YEAR = 0.5;

export type CarryforwardRow = {
  id?: number;
  originYear: number;
  originalAmountPln: number;
  remainingAmountPln: number;
};

export type CarryforwardApplication = {
  originYear: number;
  amountPln: number;
};

export type ApplyCarryforwardResult = {
  appliedPln: number;
  applications: CarryforwardApplication[];
  /** Hypothetical remaining after apply (not persisted on live GET). */
  updatedRemaining: Array<{
    originYear: number;
    remainingAmountPln: number;
  }>;
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Apply prior-year losses to a positive year gain (rules LOSS-CF-5Y / 50PCT / FIFO-YEAR).
 * Does not mutate persisted rows — caller uses result for report totals only.
 */
export function applyCarryforwardToGain(input: {
  gainPln: number;
  taxYear: number;
  rows: CarryforwardRow[];
}): ApplyCarryforwardResult {
  let remainingGain = Math.max(0, round2(input.gainPln));
  const applications: CarryforwardApplication[] = [];
  const updatedRemaining: ApplyCarryforwardResult["updatedRemaining"] = [];

  const eligible = [...input.rows]
    .filter((r) => {
      const delta = input.taxYear - r.originYear;
      return (
        delta >= 1 &&
        delta <= LOSS_CF_WINDOW_YEARS &&
        r.remainingAmountPln > 0 &&
        r.originalAmountPln > 0
      );
    })
    .sort((a, b) => a.originYear - b.originYear || (a.id ?? 0) - (b.id ?? 0));

  const remainingByOrigin = new Map(
    input.rows.map((r) => [r.originYear, round2(r.remainingAmountPln)]),
  );

  for (const row of eligible) {
    if (remainingGain <= 0) break;
    const rem = remainingByOrigin.get(row.originYear) ?? 0;
    if (rem <= 0) continue;
    const yearCap = round2(row.originalAmountPln * LOSS_CF_MAX_FRACTION_PER_YEAR);
    const take = round2(Math.min(remainingGain, rem, yearCap));
    if (take <= 0) continue;
    applications.push({ originYear: row.originYear, amountPln: take });
    remainingByOrigin.set(row.originYear, round2(rem - take));
    remainingGain = round2(remainingGain - take);
  }

  for (const [originYear, remainingAmountPln] of remainingByOrigin) {
    updatedRemaining.push({ originYear, remainingAmountPln });
  }
  updatedRemaining.sort((a, b) => a.originYear - b.originYear);

  const appliedPln = round2(
    applications.reduce((s, a) => s + a.amountPln, 0),
  );
  return { appliedPln, applications, updatedRemaining };
}

export function parseOriginYear(value: unknown): number {
  const year = Number(value);
  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    throw badRequest("originYear must be a calendar year between 2000 and 2100");
  }
  return year;
}

export function parseCarryforwardCreate(body: Record<string, unknown>): {
  originYear: number;
  originalAmountPln: Prisma.Decimal;
  remainingAmountPln: Prisma.Decimal;
  notes: string | null;
} {
  const originYear = parseOriginYear(body.originYear);
  const originalAmountPln = parseMoneyDecimal(body.originalAmountPln, "originalAmountPln");
  const remainingAmountPln =
    body.remainingAmountPln === undefined ||
    body.remainingAmountPln === null ||
    body.remainingAmountPln === ""
      ? originalAmountPln
      : parseMoneyDecimal(body.remainingAmountPln, "remainingAmountPln", {
          allowZero: true,
        });
  if (remainingAmountPln.gt(originalAmountPln)) {
    throw badRequest("remainingAmountPln cannot exceed originalAmountPln");
  }
  let notes: string | null = null;
  if (body.notes !== undefined && body.notes !== null) {
    const text = String(body.notes).trim();
    if (text.length > 500) throw badRequest("notes must be at most 500 characters");
    notes = text.length ? text : null;
  }
  return { originYear, originalAmountPln, remainingAmountPln, notes };
}

export function parseCarryforwardPatch(body: Record<string, unknown>): {
  originalAmountPln?: Prisma.Decimal;
  remainingAmountPln?: Prisma.Decimal;
  notes?: string | null;
} {
  const patch: {
    originalAmountPln?: Prisma.Decimal;
    remainingAmountPln?: Prisma.Decimal;
    notes?: string | null;
  } = {};
  if (body.originalAmountPln !== undefined) {
    patch.originalAmountPln = parseMoneyDecimal(
      body.originalAmountPln,
      "originalAmountPln",
    );
  }
  if (body.remainingAmountPln !== undefined) {
    patch.remainingAmountPln = parseMoneyDecimal(
      body.remainingAmountPln,
      "remainingAmountPln",
      { allowZero: true },
    );
  }
  if (body.notes !== undefined) {
    if (body.notes === null) {
      patch.notes = null;
    } else {
      const text = String(body.notes).trim();
      if (text.length > 500) throw badRequest("notes must be at most 500 characters");
      patch.notes = text.length ? text : null;
    }
  }
  if (Object.keys(patch).length === 0) {
    throw badRequest("No updatable fields provided");
  }
  return patch;
}
