import test from "node:test";
import assert from "node:assert/strict";
import { mergeHoldingsWithBondGross } from "./bondPositions";

test("mergeHoldingsWithBondGross composition matches nested equity merge", () => {
  const equity = new Map([
    [1, 100],
    [2, 50],
  ]);
  const bonds = new Map([
    [1, 25],
    [3, 10],
  ]);
  const metals = new Map([
    [1, 5],
    [2, 15],
  ]);
  const merged = mergeHoldingsWithBondGross(
    mergeHoldingsWithBondGross(equity, bonds),
    metals,
  );
  assert.equal(merged.get(1), 130);
  assert.equal(merged.get(2), 65);
  assert.equal(merged.get(3), 10);
});
