/**
 * Map ledger PIT-38 / crypto helper totals onto PIT-38 form field numbers.
 * Layout defaults to the 2025 MF brochure (część C/D/E). Other years reuse
 * that layout with a verify warning until a dedicated layout is added.
 */

export type Pit38FormPart = "C" | "D" | "E" | "summary";

export type Pit38FormRow = {
  part: Pit38FormPart;
  poz: number | null;
  label: string;
  amountPln: number;
  note?: string;
};

export type Pit38Form = {
  taxYear: number;
  layoutYear: number;
  layoutWarning: string | null;
  rows: Pit38FormRow[];
  /** poz. 35 + poz. 45 after form rounding. */
  totalTaxDuePln: number;
  notes: string[];
};

export type Pit38FormSecuritiesInput = {
  proceedsPln: number;
  costBasisPln: number;
  sellCommissionPln: number;
  realizedPnlPln: number;
  carryforwardAppliedPln: number;
};

export type Pit38FormCryptoInput = {
  proceedsPln: number;
  /** Acquisition + disposal costs in PLN (includes sell fees). */
  costsPln: number;
  /** Prior-year unused crypto costs (poz. 38); app does not track → usually 0. */
  priorYearUnusedCostsPln?: number;
};

const PIT38_RATE = 0.19;
const KNOWN_LAYOUT_YEAR = 2025;

/** Polish PIT rounding to full złoty (half-up for non-negative amounts). */
export function roundToFullZl(amountPln: number): number {
  if (!Number.isFinite(amountPln)) return 0;
  if (amountPln < 0) {
    return -Math.round(Math.abs(amountPln));
  }
  return Math.round(amountPln);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Build PIT-38 form field suggestions from securities + crypto helper totals.
 * Securities go to część C/D; crypto to część E — no cross-compensation.
 */
export function buildPit38Form(input: {
  taxYear: number;
  securities: Pit38FormSecuritiesInput;
  crypto: Pit38FormCryptoInput;
}): Pit38Form {
  const layoutYear = KNOWN_LAYOUT_YEAR;
  const layoutWarning =
    input.taxYear === layoutYear
      ? null
      : `Field numbers follow the ${layoutYear} PIT-38 layout — verify against the official form for ${input.taxYear}.`;

  const notes: string[] = [
    "Amounts are ledger helpers for self-filing, not a submitted return.",
    "Polish broker PIT-8C figures belong in poz. 20/21; this app puts all securities sells in poz. 22/23 (no PIT-8C import).",
    "Crypto uses lean FIFO sells (not the full annual crypto cost model); poz. 37 is an approximation.",
  ];

  const secProceeds = round2(Math.max(0, input.securities.proceedsPln));
  const secCosts = round2(
    Math.max(
      0,
      input.securities.costBasisPln + input.securities.sellCommissionPln,
    ),
  );
  const secIncome = round2(Math.max(0, secProceeds - secCosts));
  const secLoss = round2(Math.max(0, secCosts - secProceeds));
  // Prefer computed income/loss from proceeds/costs; keep CF from report.
  const cf = round2(Math.max(0, input.securities.carryforwardAppliedPln));
  const poz28 = secIncome;
  const poz29 = secLoss;
  const poz30 = Math.min(cf, poz28);
  const baseBeforeRound = Math.max(0, poz28 - poz30);
  const poz31 = roundToFullZl(baseBeforeRound);
  const poz33 = roundToFullZl(poz31 * PIT38_RATE);
  const poz34 = 0;
  const poz35 = roundToFullZl(Math.max(0, poz33 - poz34));

  const cryptoProceeds = round2(Math.max(0, input.crypto.proceedsPln));
  const cryptoCostsYear = round2(Math.max(0, input.crypto.costsPln));
  const cryptoPrior = round2(
    Math.max(0, input.crypto.priorYearUnusedCostsPln ?? 0),
  );
  const cryptoCostTotal = round2(cryptoCostsYear + cryptoPrior);
  const poz39 = round2(Math.max(0, cryptoProceeds - cryptoCostTotal));
  const poz40 = round2(Math.max(0, cryptoCostTotal - cryptoProceeds));
  const poz41 = roundToFullZl(poz39);
  const poz43 = roundToFullZl(poz41 * PIT38_RATE);
  const poz44 = 0;
  const poz45 = roundToFullZl(Math.max(0, poz43 - poz44));

  const totalTaxDuePln = round2(poz35 + poz45);

  const rows: Pit38FormRow[] = [
    {
      part: "C",
      poz: 20,
      label: "Przychód z PIT-8C (wiersz 1)",
      amountPln: 0,
      note: "Przepisz z polskiego PIT-8C (poz. 35 informacji), jeśli masz — tu 0.",
    },
    {
      part: "C",
      poz: 21,
      label: "Koszty z PIT-8C (wiersz 1)",
      amountPln: 0,
      note: "Przepisz z polskiego PIT-8C (poz. 36 + własne koszty) — tu 0.",
    },
    {
      part: "C",
      poz: 22,
      label: "Przychód bez PIT-8C / zagranica (wiersz 2)",
      amountPln: secProceeds,
    },
    {
      part: "C",
      poz: 23,
      label: "Koszty bez PIT-8C / zagranica (wiersz 2)",
      amountPln: secCosts,
    },
    {
      part: "C",
      poz: 24,
      label: "Przychód zwolniony (wiersz 3)",
      amountPln: 0,
    },
    {
      part: "C",
      poz: 25,
      label: "Koszty zwolnione (wiersz 3)",
      amountPln: 0,
    },
    {
      part: "C",
      poz: 26,
      label: "Przychód łącznie (20+22−24)",
      amountPln: secProceeds,
    },
    {
      part: "C",
      poz: 27,
      label: "Koszty łącznie (21+23−25)",
      amountPln: secCosts,
    },
    {
      part: "C",
      poz: 28,
      label: "Dochód",
      amountPln: poz28,
    },
    {
      part: "C",
      poz: 29,
      label: "Strata",
      amountPln: poz29,
    },
    {
      part: "D",
      poz: 30,
      label: "Strata z lat ubiegłych odliczana",
      amountPln: poz30,
    },
    {
      part: "D",
      poz: 31,
      label: "Podstawa obliczenia podatku",
      amountPln: poz31,
      note: "Zaokrąglona do pełnych złotych.",
    },
    {
      part: "D",
      poz: 32,
      label: "Stawka podatku",
      amountPln: PIT38_RATE * 100,
      note: "19%",
    },
    {
      part: "D",
      poz: 33,
      label: "Podatek (poz. 31 × 19%)",
      amountPln: poz33,
    },
    {
      part: "D",
      poz: 34,
      label: "Podatek zapłacony za granicą",
      amountPln: poz34,
      note: "Niemodelowane — wpisz 0 lub z dokumentów.",
    },
    {
      part: "D",
      poz: 35,
      label: "Podatek należny (papiery)",
      amountPln: poz35,
    },
    {
      part: "E",
      poz: 36,
      label: "Przychód z krypto",
      amountPln: cryptoProceeds,
    },
    {
      part: "E",
      poz: 37,
      label: "Koszty krypto w roku",
      amountPln: cryptoCostsYear,
      note: "Lean FIFO approximation.",
    },
    {
      part: "E",
      poz: 38,
      label: "Nieodliczone koszty krypto z lat ubiegłych",
      amountPln: cryptoPrior,
      note: "Wpisz z zeznania za rok wcześniejszy — app nie śledzi.",
    },
    {
      part: "E",
      poz: 39,
      label: "Dochód z krypto",
      amountPln: poz39,
    },
    {
      part: "E",
      poz: 40,
      label: "Nadwyżka kosztów krypto",
      amountPln: poz40,
    },
    {
      part: "E",
      poz: 41,
      label: "Podstawa (krypto)",
      amountPln: poz41,
      note: "Zaokrąglona do pełnych złotych.",
    },
    {
      part: "E",
      poz: 42,
      label: "Stawka podatku (krypto)",
      amountPln: PIT38_RATE * 100,
      note: "19%",
    },
    {
      part: "E",
      poz: 43,
      label: "Podatek (poz. 41 × 19%)",
      amountPln: poz43,
    },
    {
      part: "E",
      poz: 44,
      label: "Podatek zapłacony za granicą (krypto)",
      amountPln: poz44,
      note: "Niemodelowane.",
    },
    {
      part: "E",
      poz: 45,
      label: "Podatek należny (krypto)",
      amountPln: poz45,
    },
    {
      part: "summary",
      poz: null,
      label: "Razem do zapłaty (poz. 35 + poz. 45)",
      amountPln: totalTaxDuePln,
    },
  ];

  return {
    taxYear: input.taxYear,
    layoutYear,
    layoutWarning,
    rows,
    totalTaxDuePln,
    notes,
  };
}
