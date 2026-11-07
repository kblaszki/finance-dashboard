import assert from "node:assert/strict";
import test from "node:test";
import { Prisma } from "@prisma/client";
import {
  parseCorporateActionBody,
  parseCorporateActionKind,
  parseSplitRatio,
  scaleOpenLotForSplit,
} from "./corporateActions";

test("parseCorporateActionKind accepts SPLIT and audit kinds", () => {
  assert.equal(parseCorporateActionKind("split"), "SPLIT");
  assert.equal(parseCorporateActionKind("MERGER_AUDIT"), "MERGER_AUDIT");
  assert.throws(() => parseCorporateActionKind("BUY"), /kind must be/);
});

test("parseSplitRatio requires positive integers", () => {
  assert.deepEqual(parseSplitRatio(2, 1), { ratioNum: 2, ratioDen: 1 });
  assert.throws(() => parseSplitRatio(0, 1), /ratioNum/);
  assert.throws(() => parseSplitRatio(2, 1.5), /ratioDen/);
});

test("scaleOpenLotForSplit doubles qty and halves unitCost for 2-for-1", () => {
  const scaled = scaleOpenLotForSplit(
    new Prisma.Decimal(10),
    new Prisma.Decimal(100),
    2,
    1,
  );
  assert.equal(scaled.quantityOpen.toString(), "20");
  assert.equal(scaled.unitCost.toString(), "50");
  // cost basis preserved
  assert.equal(
    scaled.quantityOpen.mul(scaled.unitCost).toNumber(),
    10 * 100,
  );
});

test("scaleOpenLotForSplit reverse 1-for-2 halves qty doubles cost", () => {
  const scaled = scaleOpenLotForSplit(
    new Prisma.Decimal(10),
    new Prisma.Decimal(100),
    1,
    2,
  );
  assert.equal(scaled.quantityOpen.toString(), "5");
  assert.equal(scaled.unitCost.toString(), "200");
});

test("parseCorporateActionBody requires ratio only for SPLIT", () => {
  const split = parseCorporateActionBody({
    kind: "SPLIT",
    instrumentId: 3,
    ratioNum: 2,
    ratioDen: 1,
  });
  assert.equal(split.kind, "SPLIT");
  assert.equal(split.ratioNum, 2);
  assert.equal(split.ratioDen, 1);

  const audit = parseCorporateActionBody({
    kind: "MERGER_AUDIT",
    instrumentId: 3,
    notes: "Acme merges into Foo",
  });
  assert.equal(audit.kind, "MERGER_AUDIT");
  assert.equal(audit.ratioNum, null);
  assert.equal(audit.notes, "Acme merges into Foo");

  assert.throws(
    () =>
      parseCorporateActionBody({
        kind: "SPLIT",
        instrumentId: 3,
      }),
    /ratioNum/,
  );
});
