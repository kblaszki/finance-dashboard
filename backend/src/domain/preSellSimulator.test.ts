import assert from "node:assert/strict";
import test from "node:test";
import { Prisma } from "@prisma/client";
import { allocateFifoFromOpenLots } from "./preSellSimulator";

test("allocateFifoFromOpenLots consumes oldest lots first", () => {
  const allocs = allocateFifoFromOpenLots(
    [
      {
        id: 1,
        openedAt: new Date("2025-01-01T12:00:00.000Z"),
        quantityOpen: 5,
        unitCost: 10,
        commissionOpen: 2,
      },
      {
        id: 2,
        openedAt: new Date("2025-06-01T12:00:00.000Z"),
        quantityOpen: 10,
        unitCost: 12,
        commissionOpen: 0,
      },
    ],
    new Prisma.Decimal(8),
  );
  assert.equal(allocs.length, 2);
  assert.equal(allocs[0]!.lotId, 1);
  assert.equal(Number(allocs[0]!.quantity), 5);
  assert.equal(allocs[1]!.lotId, 2);
  assert.equal(Number(allocs[1]!.quantity), 3);
});

test("allocateFifoFromOpenLots rejects insufficient qty", () => {
  assert.throws(
    () =>
      allocateFifoFromOpenLots(
        [
          {
            id: 1,
            openedAt: new Date("2025-01-01T12:00:00.000Z"),
            quantityOpen: 2,
            unitCost: 1,
            commissionOpen: 0,
          },
        ],
        new Prisma.Decimal(3),
      ),
    /insufficient open quantity/,
  );
});
