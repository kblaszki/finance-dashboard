import assert from "node:assert/strict";
import test from "node:test";
import { belkaCsv, parseBelkaCategoryIdsBody } from "./belka";

test("parseBelkaCategoryIdsBody accepts unique positive ints", () => {
  assert.deepEqual(parseBelkaCategoryIdsBody({ categoryIds: [3, 1, 3] }), [
    3, 1, 3,
  ]);
  assert.deepEqual(parseBelkaCategoryIdsBody({ categoryIds: [] }), []);
});

test("parseBelkaCategoryIdsBody rejects bad shapes", () => {
  assert.throws(() => parseBelkaCategoryIdsBody(null), /object/);
  assert.throws(
    () => parseBelkaCategoryIdsBody({ categoryIds: "x" }),
    /array/,
  );
  assert.throws(
    () => parseBelkaCategoryIdsBody({ categoryIds: [0] }),
    /positive/,
  );
});

test("belkaCsv emits header and rows", () => {
  const csv = belkaCsv(
    {
      basePln: 100,
      taxDuePln: 19,
      categoryIds: [5],
      ratesUsed: [],
      exclusions: [],
      rows: [
        {
          cashTransactionId: 11,
          accountId: 2,
          accountName: "Cash",
          accountType: "CASH",
          categoryId: 5,
          categoryName: "Interest credit",
          occurredAt: "2025-03-01T12:00:00.000Z",
          warsawDate: "2025-03-01",
          amount: 100,
          currency: "PLN",
          amountPln: 100,
          fxAsOfYmd: null,
        },
      ],
    },
    "pl-tax-2025.3",
  );
  assert.match(csv, /^cashTransactionId,/);
  assert.match(csv, /11,2025-03-01,Cash,Interest credit,100,PLN,100,,pl-tax-2025.3/);
});
