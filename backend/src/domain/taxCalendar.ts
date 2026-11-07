import { utcDateFromYmd } from "./fx";

const WARSAW_TZ = "Europe/Warsaw";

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

/**
 * Loose UTC window covering Europe/Warsaw tax-year dates (with D-1 FX padding).
 * Callers still filter with warsawYmd for exact year membership.
 */
export function taxYearOccurredAtWindow(taxYear: number): {
  gte: Date;
  lte: Date;
} {
  return {
    gte: utcDateFromYmd(`${taxYear - 1}-12-30`),
    lte: utcDateFromYmd(`${taxYear + 1}-01-02`),
  };
}
