import assert from "node:assert/strict";
import test from "node:test";
import { Prisma } from "@prisma/client";
import {
  bondGrossFromPositions,
  mergeHoldingsWithBondGross,
} from "./bondPositions";

function fakeBond(overrides: {
  id: number;
  accountId: number;
  quantity?: number;
  periodStart?: Date;
  maturityDate?: Date;
}) {
  return {
    id: overrides.id,
    accountId: overrides.accountId,
    seriesCode: "COI0328",
    issuer: "SKARB_PANSTWA",
    quantity: new Prisma.Decimal(overrides.quantity ?? 10),
    unitNominal: new Prisma.Decimal(100),
    unitPurchasePrice: new Prisma.Decimal(100),
    purchasedAt: new Date("2025-01-01T00:00:00.000Z"),
    rateKind: "FIXED",
    currentAnnualRatePct: new Prisma.Decimal(6.5),
    couponFrequency: "ANNUAL",
    periodStart: overrides.periodStart ?? new Date("2025-01-01T00:00:00.000Z"),
    maturityDate:
      overrides.maturityDate ?? new Date("2030-01-01T00:00:00.000Z"),
    earlyExitFeePerUnit: new Prisma.Decimal(1),
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

test("bondGrossFromPositions groups by account and values asOf", () => {
  const positions = [
    fakeBond({ id: 1, accountId: 10 }),
    fakeBond({ id: 2, accountId: 10, quantity: 5 }),
    fakeBond({ id: 3, accountId: 20, quantity: 1 }),
  ];
  const asOf = new Date("2026-01-01T00:00:00.000Z");
  const gross = bondGrossFromPositions(positions, asOf);
  assert.equal(gross.size, 2);
  // 10 units @ 6.5% for 365d → 1065; 5 units → 532.5; account 10 = 1597.5
  assert.equal(gross.get(10), 1597.5);
  // 1 unit → 106.5
  assert.equal(gross.get(20), 106.5);
});

test("bondGrossFromPositions returns empty map for empty input", () => {
  assert.equal(bondGrossFromPositions([], new Date()).size, 0);
});

test("mergeHoldingsWithBondGross adds bond gross into holdings map", () => {
  const holdings = new Map([[1, 100], [2, 50]]);
  const bonds = new Map([[1, 10.5], [3, 7]]);
  const merged = mergeHoldingsWithBondGross(holdings, bonds);
  assert.equal(merged.get(1), 110.5);
  assert.equal(merged.get(2), 50);
  assert.equal(merged.get(3), 7);
});
