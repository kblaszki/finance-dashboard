import assert from "node:assert/strict";
import { test } from "node:test";
import {
  fineMassGrams,
  fineMassTroyOz,
  TROY_OUNCE_GRAMS,
  valueMetalPosition,
} from "./metalValuation";

test("fineMassGrams applies quantity × unit mass × purity", () => {
  const grams = fineMassGrams({
    quantity: 2,
    unitMassGrams: 31.1034768,
    purity: 0.9999,
  });
  assert.ok(Math.abs(grams.toNumber() - 2 * TROY_OUNCE_GRAMS * 0.9999) < 1e-6);
});

test("fineMassTroyOz divides by troy ounce grams", () => {
  const oz = fineMassTroyOz(fineMassGrams({
    quantity: 1,
    unitMassGrams: TROY_OUNCE_GRAMS,
    purity: 1,
  }));
  assert.equal(oz.toNumber(), 1);
});

test("valueMetalPosition converts USD MTM into account currency", () => {
  const valuation = valueMetalPosition({
    quantity: 1,
    unitMassGrams: TROY_OUNCE_GRAMS,
    purity: 1,
    unitCost: 8000,
    costCurrency: "PLN",
    accountCurrency: "PLN",
    priceUsdPerOz: 2000,
    priceAsOfYmd: "2026-01-15",
    convert: (amount, from, to) => {
      if (from === to) return amount;
      if (from === "USD" && to === "PLN") return amount * 4;
      return null;
    },
  });
  assert.equal(valuation.priceMissing, false);
  assert.equal(valuation.grossValueUsd, 2000);
  assert.equal(valuation.grossValueAccountCcy, 8000);
  assert.equal(valuation.costBasisAccountCcy, 8000);
  assert.equal(valuation.unrealizedPnlAccountCcy, 0);
});

test("valueMetalPosition flags missing price without throwing", () => {
  const valuation = valueMetalPosition({
    quantity: 1,
    unitMassGrams: 100,
    purity: 0.999,
    unitCost: 100,
    costCurrency: "PLN",
    accountCurrency: "PLN",
    priceUsdPerOz: null,
    priceAsOfYmd: null,
    convert: (amount, from, to) => (from === to ? amount : null),
  });
  assert.equal(valuation.priceMissing, true);
  assert.equal(valuation.grossValueAccountCcy, null);
  assert.ok(valuation.fineMassGrams > 0);
});
