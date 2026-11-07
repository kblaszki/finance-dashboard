import assert from "node:assert/strict";
import test from "node:test";
import { applyCarryforwardToGain } from "./taxLossCarryforward";

test("applyCarryforwardToGain oldest-first within 50% and 5-year window", () => {
  const result = applyCarryforwardToGain({
    gainPln: 80,
    taxYear: 2025,
    rows: [
      {
        originYear: 2020,
        originalAmountPln: 100,
        remainingAmountPln: 100,
      },
      {
        originYear: 2023,
        originalAmountPln: 40,
        remainingAmountPln: 40,
      },
      {
        originYear: 2019,
        originalAmountPln: 50,
        remainingAmountPln: 50,
      },
    ],
  });
  // 2019 is outside 5y window (2025-2019=6). 2020 first: min(80,100,50)=50. Then 2023: min(30,40,20)=20.
  assert.equal(result.appliedPln, 70);
  assert.deepEqual(result.applications, [
    { originYear: 2020, amountPln: 50 },
    { originYear: 2023, amountPln: 20 },
  ]);
});

test("applyCarryforwardToGain is zero when year net is not positive", () => {
  const result = applyCarryforwardToGain({
    gainPln: -10,
    taxYear: 2025,
    rows: [
      { originYear: 2024, originalAmountPln: 100, remainingAmountPln: 100 },
    ],
  });
  assert.equal(result.appliedPln, 0);
  assert.equal(result.applications.length, 0);
});

test("applyCarryforwardToGain uses ≤5M lump-sum cap when elected for tax year", () => {
  const result = applyCarryforwardToGain({
    gainPln: 900_000,
    taxYear: 2025,
    rows: [
      {
        originYear: 2023,
        originalAmountPln: 1_000_000,
        remainingAmountPln: 1_000_000,
        lumpSumTaxYear: 2025,
      },
    ],
  });
  // 50% would cap at 500k; lump-sum allows full remaining up to 5M / gain.
  assert.equal(result.appliedPln, 900_000);
  assert.deepEqual(result.applications, [
    { originYear: 2023, amountPln: 900_000 },
  ]);
});

test("lump-sum election ignored in other tax years (50% path)", () => {
  const result = applyCarryforwardToGain({
    gainPln: 900_000,
    taxYear: 2026,
    rows: [
      {
        originYear: 2023,
        originalAmountPln: 1_000_000,
        remainingAmountPln: 1_000_000,
        lumpSumTaxYear: 2025,
      },
    ],
  });
  assert.equal(result.appliedPln, 500_000);
});
