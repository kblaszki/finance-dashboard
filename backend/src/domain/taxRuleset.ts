/** Versioned Polish personal tax constants (PIT-38 helper + lean surfaces). */

export const TAX_DISCLAIMER =
  "Versioned ledger helper — not legal advice and not an e-Deklaracje submission (not a full tax return). PIT-38 applies documented FIFO/FX rules for securities capital gains; PIT/ZG, crypto, and rental are lean estimates. You remain responsible for the return filed with the tax office. Interest, Polish dividends, and domestic fund redemptions withheld at source are outside this report.";

export type TaxRuleset = {
  rulesetVersion: string;
  taxYear: number;
  /** PIT-38 flat rate (rule PIT38-RATE). */
  pit38Rate: number;
};

/**
 * Resolve ruleset for a calendar tax year.
 * Patch `.13` = remove Belka lean section; capital-gains naming only.
 */
export function resolveTaxRuleset(taxYear: number): TaxRuleset {
  if (!Number.isInteger(taxYear) || taxYear < 2000 || taxYear > 2100) {
    throw new Error(`taxYear out of range: ${taxYear}`);
  }
  return {
    rulesetVersion: `pl-tax-${taxYear}.13`,
    taxYear,
    pit38Rate: 0.19,
  };
}
