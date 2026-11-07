import assert from "node:assert/strict";
import test from "node:test";
import { Prisma } from "@prisma/client";
import { type GetMidFn } from "./fx";
import { amountToPlnAtFxYmd, costSlicesToPln } from "./taxFx";

test("costSlicesToPln uses acquisition-date D-1 mids per lot", async () => {
  const calls: string[] = [];
  const getMid: GetMidFn = async (currency, asOf) => {
    calls.push(`${currency}:${asOf.toISOString().slice(0, 10)}`);
    // Jan acquisition mid 4.0; Aug sale-side would be 5.0 if wrongly used
    if (asOf.toISOString().startsWith("2025-12-31")) {
      return new Prisma.Decimal(4);
    }
    if (asOf.toISOString().startsWith("2026-05-28")) {
      return new Prisma.Decimal(5);
    }
    return new Prisma.Decimal(4);
  };
  const pln = await costSlicesToPln({
    currency: "USD",
    slices: [
      {
        amountMajor: 100,
        openedAt: new Date("2026-01-01T12:00:00.000Z"),
      },
    ],
    getMid,
  });
  assert.equal(pln, 400);
  assert.ok(calls.some((c) => c.includes("2025-12-31")));
  assert.ok(!calls.some((c) => c.includes("2026-05-28")));
});

test("amountToPlnAtFxYmd is identity for PLN", async () => {
  const getMid: GetMidFn = async () => {
    throw new Error("should not call getMid for PLN");
  };
  const out = await amountToPlnAtFxYmd({
    amount: 12.5,
    currency: "PLN",
    fxWarsawYmd: "2026-06-15",
    getMid,
  });
  assert.equal(out.pln, 12.5);
  assert.equal(out.fxAsOfYmd, null);
});
