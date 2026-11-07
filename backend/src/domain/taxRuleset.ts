/** Filing-grade Polish personal tax constants, versioned per calendar year. */

export const TAX_DISCLAIMER =
  "Filing-grade helper only — not legal advice and not an e-Deklaracje submission. You remain responsible for the return filed with the tax office. Belka estimates assume interest/coupon income you mapped; banks often withhold at source.";

export type TaxRuleset = {
  rulesetVersion: string;
  taxYear: number;
  /** PIT-38 flat rate (rule PIT38-RATE). */
  pit38Rate: number;
  /** Belka flat rate on interest/coupons (rule BELKA-RATE). */
  belkaRate: number;
};

/**
 * Resolve ruleset for a calendar tax year.
 * Patch `.5` = Phase 4b+5 lean (position transfers; tax overview/calendar; derivatives notice).
 */
export function resolveTaxRuleset(taxYear: number): TaxRuleset {
  if (!Number.isInteger(taxYear) || taxYear < 2000 || taxYear > 2100) {
    throw new Error(`taxYear out of range: ${taxYear}`);
  }
  return {
    rulesetVersion: `pl-tax-${taxYear}.5`,
    taxYear,
    pit38Rate: 0.19,
    belkaRate: 0.19,
  };
}
