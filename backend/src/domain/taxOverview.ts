import type { PrismaClient } from "@prisma/client";
import type { DerivativesNotice } from "./derivativesNotice";
import type { GetMidFn } from "./fx";
import { buildPit38Form, type Pit38Form } from "./pit38FormFields";
import { buildRentalSection } from "./rental";
import {
  resolveCryptoPitSection,
  resolvePit38Report,
  resolvePitZgSection,
} from "./taxSnapshot";
import { buildWrapperYearSummary } from "./taxWrapperEvents";

type Db = PrismaClient;

export type TaxOverviewPitZg = {
  basePln: number;
  byCountry: { country: string; amountPln: number; count: number }[];
  unassignedIncomeCount: number;
  rowCount: number;
  stale: boolean;
  frozenAt: string | null;
};

export type TaxOverviewCrypto = {
  basePln: number;
  taxDuePln: number;
  sellCount: number;
  stale: boolean;
  frozenAt: string | null;
};

export type TaxOverviewRental = {
  incomePln: number;
  expensePln: number;
  netPln: number;
  accountCount: number;
  note: string;
};

export type TaxOverviewWrappers = {
  contributionPln: number;
  withdrawalPln: number;
  contributionCount: number;
  withdrawalCount: number;
  note: string;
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
  pitZg: TaxOverviewPitZg;
  cryptoPit: TaxOverviewCrypto;
  rental: TaxOverviewRental;
  wrappers: TaxOverviewWrappers;
  placeholders: never[];
  derivativesNotice: DerivativesNotice;
  /** PIT-38 form field mapping (część C/D/E) for self-filing. */
  pit38Form: Pit38Form;
};

/**
 * Thin aggregator for the tax-year hub.
 * `mode=frozen` fails closed: missing PIT-38 / PIT-ZG / crypto freeze → notFound (no silent live fallback).
 */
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

  const pitZg = await resolvePitZgSection({
    db: input.db,
    userId: input.userId,
    taxYear: input.taxYear,
    getMid: input.getMid,
    mode: input.mode,
  });

  const cryptoPit = await resolveCryptoPitSection({
    db: input.db,
    userId: input.userId,
    taxYear: input.taxYear,
    getMid: input.getMid,
    mode: input.mode,
  });

  const rental = await buildRentalSection({
    db: input.db,
    userId: input.userId,
    taxYear: input.taxYear,
    getMid: input.getMid,
  });

  const wrappers = await buildWrapperYearSummary({
    db: input.db,
    userId: input.userId,
    taxYear: input.taxYear,
  });

  const cryptoProceedsPln = cryptoPit.sells.reduce(
    (s, r) => s + r.proceedsPln,
    0,
  );
  const cryptoCostsPln = cryptoPit.sells.reduce(
    (s, r) => s + (r.proceedsPln - r.realizedPnlPln),
    0,
  );

  const pit38Form = buildPit38Form({
    taxYear: input.taxYear,
    securities: {
      proceedsPln: report.totals.proceedsPln,
      costBasisPln: report.totals.costBasisPln,
      sellCommissionPln: report.totals.sellCommissionPln,
      realizedPnlPln: report.totals.realizedPnlPln,
      carryforwardAppliedPln: report.totals.carryforwardAppliedPln,
    },
    crypto: {
      proceedsPln: cryptoProceedsPln,
      costsPln: cryptoCostsPln,
    },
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
    pitZg: {
      basePln: pitZg.basePln,
      byCountry: pitZg.byCountry,
      unassignedIncomeCount: pitZg.unassignedIncomeCount,
      rowCount: pitZg.rows.length,
      stale: pitZg.stale,
      frozenAt: pitZg.frozenAt,
    },
    cryptoPit: {
      basePln: cryptoPit.basePln,
      taxDuePln: cryptoPit.taxDuePln,
      sellCount: cryptoPit.sells.length,
      stale: cryptoPit.stale,
      frozenAt: cryptoPit.frozenAt,
    },
    rental: {
      incomePln: rental.incomePln,
      expensePln: rental.expensePln,
      netPln: rental.netPln,
      accountCount: rental.byAccount.length,
      note: rental.note,
    },
    wrappers: {
      contributionPln: wrappers.contributionPln,
      withdrawalPln: wrappers.withdrawalPln,
      contributionCount: wrappers.contributionCount,
      withdrawalCount: wrappers.withdrawalCount,
      note: wrappers.note,
    },
    placeholders: [],
    derivativesNotice: report.derivativesNotice,
    pit38Form,
  };
}
