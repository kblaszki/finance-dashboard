import { Prisma } from "@prisma/client";

/** Troy ounce in grams (exact industry constant). */
export const TROY_OUNCE_GRAMS = 31.1034768;

export const METAL_KINDS = [
  "GOLD",
  "SILVER",
  "PLATINUM",
  "PALLADIUM",
] as const;
export type MetalKind = (typeof METAL_KINDS)[number];

export const METAL_FORMS = ["BULLION_BAR", "INVESTMENT_COIN"] as const;
export type MetalForm = (typeof METAL_FORMS)[number];

/** Yahoo futures providerSymbol (USD per troy ounce) per metal. */
export const METAL_YAHOO_SYMBOL: Record<MetalKind, string> = {
  GOLD: "GC=F",
  SILVER: "SI=F",
  PLATINUM: "PL=F",
  PALLADIUM: "PA=F",
};

export function fineMassGrams(input: {
  quantity: Prisma.Decimal | number | string;
  unitMassGrams: Prisma.Decimal | number | string;
  purity: Prisma.Decimal | number | string;
}): Prisma.Decimal {
  return new Prisma.Decimal(input.quantity)
    .mul(input.unitMassGrams)
    .mul(input.purity)
    .toDecimalPlaces(8, Prisma.Decimal.ROUND_HALF_UP);
}

export function fineMassTroyOz(fineGrams: Prisma.Decimal): Prisma.Decimal {
  return fineGrams
    .div(TROY_OUNCE_GRAMS)
    .toDecimalPlaces(8, Prisma.Decimal.ROUND_HALF_UP);
}

export type MetalValuationResult = {
  fineMassGrams: number;
  fineMassTroyOz: number;
  priceUsdPerOz: number | null;
  priceAsOf: string | null;
  priceMissing: boolean;
  grossValueUsd: number | null;
  grossValueAccountCcy: number | null;
  costBasisAccountCcy: number | null;
  unrealizedPnlAccountCcy: number | null;
  fxMissing: boolean;
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * MTM a bullion lot: fine oz × USD/oz futures close, converted to account currency.
 * Soft-fails (nulls + flags) when price or FX is missing — never throws for equity rollups.
 */
export function valueMetalPosition(input: {
  quantity: Prisma.Decimal | number | string;
  unitMassGrams: Prisma.Decimal | number | string;
  purity: Prisma.Decimal | number | string;
  unitCost: Prisma.Decimal | number | string;
  costCurrency: string;
  accountCurrency: string;
  priceUsdPerOz: number | null;
  priceAsOfYmd: string | null;
  /** Convert major units; return null on soft FX miss. */
  convert: (amount: number, from: string, to: string) => number | null;
}): MetalValuationResult {
  const fineGrams = fineMassGrams(input);
  const fineOz = fineMassTroyOz(fineGrams);
  const fineMassGramsNum = fineGrams.toNumber();
  const fineMassTroyOzNum = fineOz.toNumber();

  const qty = new Prisma.Decimal(input.quantity);
  const unitCost = new Prisma.Decimal(input.unitCost);
  const costInCostCcy = qty
    .mul(unitCost)
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
    .toNumber();
  const costBasisAccountCcy = input.convert(
    costInCostCcy,
    input.costCurrency,
    input.accountCurrency,
  );

  if (input.priceUsdPerOz == null || !(input.priceUsdPerOz > 0)) {
    return {
      fineMassGrams: fineMassGramsNum,
      fineMassTroyOz: fineMassTroyOzNum,
      priceUsdPerOz: null,
      priceAsOf: input.priceAsOfYmd,
      priceMissing: true,
      grossValueUsd: null,
      grossValueAccountCcy: null,
      costBasisAccountCcy:
        costBasisAccountCcy == null ? null : round2(costBasisAccountCcy),
      unrealizedPnlAccountCcy: null,
      fxMissing: costBasisAccountCcy == null,
    };
  }

  const grossUsd = fineOz
    .mul(input.priceUsdPerOz)
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
    .toNumber();
  const grossAccount = input.convert(grossUsd, "USD", input.accountCurrency);
  const fxMissing =
    grossAccount == null ||
    (costBasisAccountCcy == null && costInCostCcy !== 0);
  const grossValueAccountCcy =
    grossAccount == null ? null : round2(grossAccount);
  const costRounded =
    costBasisAccountCcy == null ? null : round2(costBasisAccountCcy);
  const unrealized =
    grossValueAccountCcy == null || costRounded == null
      ? null
      : round2(grossValueAccountCcy - costRounded);

  return {
    fineMassGrams: fineMassGramsNum,
    fineMassTroyOz: fineMassTroyOzNum,
    priceUsdPerOz: input.priceUsdPerOz,
    priceAsOf: input.priceAsOfYmd,
    priceMissing: false,
    grossValueUsd: round2(grossUsd),
    grossValueAccountCcy,
    costBasisAccountCcy: costRounded,
    unrealizedPnlAccountCcy: unrealized,
    fxMissing,
  };
}
