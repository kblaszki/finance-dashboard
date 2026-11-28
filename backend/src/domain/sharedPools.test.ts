import assert from "node:assert/strict";
import test from "node:test";
import {
  OWNER_KEY,
  allocateEqualShares,
  allocateWeightedShares,
  buildSettlementLines,
  expandCategoryIds,
  matchingExpenseIds,
  summarizePool,
} from "./sharedPools";

test("expandCategoryIds includes descendants and ignores unrelated branches", () => {
  const ids = expandCategoryIds(
    [
      { id: 1, parentId: null },
      { id: 2, parentId: 1 },
      { id: 3, parentId: 2 },
      { id: 4, parentId: null },
    ],
    [1],
  );
  assert.deepEqual(ids.sort((a, b) => a - b), [1, 2, 3]);
});

test("matchingExpenseIds counts a row once and respects the window", () => {
  const day = new Date("2026-06-15T12:00:00.000Z");
  const ids = matchingExpenseIds(
    [
      { id: 1, occurredAt: day, categoryId: 2, tagIds: [9] },
      { id: 2, occurredAt: day, categoryId: 4, tagIds: [] },
      { id: 3, occurredAt: new Date("2026-01-01T00:00:00.000Z"), categoryId: 2, tagIds: [] },
      { id: 4, occurredAt: day, categoryId: null, tagIds: [9] },
    ],
    {
      categoryIds: [1, 2, 3],
      tagIds: [9],
      startsOn: new Date("2026-06-01T00:00:00.000Z"),
      endsOn: new Date("2026-06-30T00:00:00.000Z"),
    },
  );
  assert.deepEqual(ids, [1, 4]);
});

test("allocateEqualShares gives leftover cents to the owner", () => {
  const shares = allocateEqualShares(100, [OWNER_KEY, "p:1", "p:2"]);
  assert.equal(shares.get(OWNER_KEY), 34);
  assert.equal(shares.get("p:1"), 33);
  assert.equal(shares.get("p:2"), 33);
  assert.equal([...shares.values()].reduce((sum, value) => sum + value, 0), 100);
});

test("allocateWeightedShares uses largest remainder for 60/40", () => {
  const shares = allocateWeightedShares(10001, [
    { id: OWNER_KEY, weight: 60 },
    { id: "p:1", weight: 40 },
  ]);
  assert.equal(shares.get(OWNER_KEY), 6001);
  assert.equal(shares.get("p:1"), 4000);
});

test("summarizePool settles an equal split and blocks when FX is missing", () => {
  const ready = summarizePool({
    shareMode: "EQUAL",
    ownerWeight: 1,
    people: [
      { personId: null, name: "You", weight: 1 },
      { personId: 7, name: "Anna", weight: 1 },
    ],
    lines: [
      { personId: null, poolMinor: 540000 },
      { personId: 7, poolMinor: 280000 },
    ],
  });
  assert.equal(ready.settlementReady, true);
  assert.equal(ready.totalMinor, 820000);
  const you = ready.people.find((person) => person.personId == null);
  const anna = ready.people.find((person) => person.personId === 7);
  assert.equal(you?.shareMinor, 410000);
  assert.equal(anna?.shareMinor, 410000);
  assert.equal(you?.netMinor, 130000);
  assert.equal(anna?.netMinor, -130000);
  assert.deepEqual(ready.settlements, [
    {
      fromPersonId: 7,
      fromName: "Anna",
      toPersonId: null,
      toName: "You",
      amountMinor: 130000,
    },
  ]);

  const blocked = summarizePool({
    shareMode: "WEIGHTS",
    ownerWeight: 60,
    people: [
      { personId: null, name: "You", weight: 60 },
      { personId: 7, name: "Anna", weight: 40 },
    ],
    lines: [
      { personId: null, poolMinor: 10000 },
      { personId: 7, poolMinor: null },
    ],
  });
  assert.equal(blocked.settlementReady, false);
  assert.equal(blocked.totalMinor, null);
  assert.equal(blocked.settlements.length, 0);
  assert.equal(blocked.people[0]?.paidMinor, null);
});

test("buildSettlementLines pairs the largest balances first", () => {
  const lines = buildSettlementLines([
    { id: OWNER_KEY, personId: null, name: "You", netMinor: 100 },
    { id: "p:1", personId: 1, name: "Anna", netMinor: -60 },
    { id: "p:2", personId: 2, name: "Bob", netMinor: -40 },
  ]);
  assert.deepEqual(
    lines.map((line) => [line.fromName, line.toName, line.amountMinor]),
    [
      ["Anna", "You", 60],
      ["Bob", "You", 40],
    ],
  );
});

test("summarizePool ignores excluded rows and applies a 60/40 weight", () => {
  const summary = summarizePool({
    shareMode: "WEIGHTS",
    ownerWeight: 60,
    people: [
      { personId: null, name: "You", weight: 60 },
      { personId: 3, name: "Anna", weight: 40 },
    ],
    lines: [
      { personId: null, poolMinor: 6000 },
      { personId: null, poolMinor: 9999, excluded: true },
      { personId: 3, poolMinor: 4000 },
    ],
  });
  assert.equal(summary.totalMinor, 10000);
  assert.equal(summary.people.find((person) => person.personId == null)?.shareMinor, 6000);
  assert.equal(summary.people.find((person) => person.personId === 3)?.shareMinor, 4000);
  assert.equal(summary.settlements.length, 0);
});
