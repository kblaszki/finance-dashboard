import type { PrismaClient } from "@prisma/client";
import type { DerivativesNotice } from "./derivativesNotice";
import type { GetMidFn } from "./fx";
import { buildPitZgSection } from "./pitZg";
import { resolvePit38Report } from "./taxSnapshot";

type Db = PrismaClient;

export type TaxOverviewPlaceholder = {
  key: "crypto" | "rental";
  title: string;
  status: "coming_soon";
  note: string;
};

export type TaxOverviewPitZg = {
  basePln: number;
  byCountry: { country: string; amountPln: number; count: number }[];
  unassignedIncomeCount: number;
  rowCount: number;
};

export type TaxOverview = {
  taxYear: number;
  rulesetVersion: string;
  disclaimer: string;
  mode: "live" | "frozen";
  stale: boolean;
  frozenAt: string | null;
  pit38: {
    taxableGainPln: number;
    taxDuePln: number;
    realizedPnlPln: number;
    carryforwardAppliedPln: number;
    sellCount: number;
  };
  belka: {
    basePln: number;
    taxDuePln: number;
    rowCount: number;
  };
  pitZg: TaxOverviewPitZg;
  placeholders: TaxOverviewPlaceholder[];
  derivativesNotice: DerivativesNotice;
};

const PLACEHOLDERS: TaxOverviewPlaceholder[] = [
  {
    key: "crypto",
    title: "Crypto (PIT scale)",
    status: "coming_soon",
    note: "Coming when crypto lots domain ships (FR-043).",
  },
  {
    key: "rental",
    title: "Rental (PIT-36 / ryczałt)",
    status: "coming_soon",
    note: "Coming when property cash-flow domain ships (FR-026).",
  },
];

/** Thin aggregator over PIT-38/Belka/PIT-ZG for the tax-year hub (FR-046). */
export async function buildTaxOverview(input: {
  db: Db;
  userId: number;
  taxYear: number;
  getMid: GetMidFn;
  mode: "live" | "frozen";
}): Promise<TaxOverview> {
  const report = await resolvePit38Report({
    db: input.db,
    userId: input.userId,
    taxYear: input.taxYear,
    getMid: input.getMid,
    mode: input.mode,
  });
  const pitZg = await buildPitZgSection({
    db: input.db,
    userId: input.userId,
    taxYear: input.taxYear,
    getMid: input.getMid,
  });
  return {
    taxYear: report.taxYear,
    rulesetVersion: report.rulesetVersion,
    disclaimer: report.disclaimer,
    mode: report.mode,
    stale: report.stale,
    frozenAt: report.frozenAt,
    pit38: {
      taxableGainPln: report.totals.taxableGainPln,
      taxDuePln: report.totals.taxDuePln,
      realizedPnlPln: report.totals.realizedPnlPln,
      carryforwardAppliedPln: report.totals.carryforwardAppliedPln,
      sellCount: report.sells.length,
    },
    belka: {
      basePln: report.belka.basePln,
      taxDuePln: report.belka.taxDuePln,
      rowCount: report.belka.rows.length,
    },
    pitZg: {
      basePln: pitZg.basePln,
      byCountry: pitZg.byCountry,
      unassignedIncomeCount: pitZg.unassignedIncomeCount,
      rowCount: pitZg.rows.length,
    },
    placeholders: PLACEHOLDERS,
    derivativesNotice: report.derivativesNotice,
  };
}
