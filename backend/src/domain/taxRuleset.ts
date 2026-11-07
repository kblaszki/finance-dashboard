/** Versioned Polish personal tax constants (PIT-38 helper + lean surfaces). */

export const TAX_DISCLAIMER =
  "Versioned ledger helper — not legal advice and not an e-Deklaracje submission (not a full tax return). PIT-38 applies documented FIFO/FX rules; Belka, PIT/ZG, crypto, and rental are lean estimates. You remain responsible for the return filed with the tax office. Belka assumes gross mapped interest/coupon income — banks often withhold at source.";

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
 * Patch `.12` = acquisition-date FX for costs + CF lump-sum election (≤5M).
 */
export function resolveTaxRuleset(taxYear: number): TaxRuleset {
  if (!Number.isInteger(taxYear) || taxYear < 2000 || taxYear > 2100) {
    throw new Error(`taxYear out of range: ${taxYear}`);
  }
  return {
    rulesetVersion: `pl-tax-${taxYear}.12`,
    taxYear,
    pit38Rate: 0.19,
    belkaRate: 0.19,
  };
}
