import assert from "node:assert/strict";
import test from "node:test";
import { parsePositionTransferBody } from "./positionTransfers";

test("parsePositionTransferBody requires ids and positive quantity", () => {
  const parsed = parsePositionTransferBody({
    toAccountId: 2,
    instrumentId: 7,
    quantity: 3.5,
    notes: "  move  ",
  });
  assert.equal(parsed.toAccountId, 2);
  assert.equal(parsed.instrumentId, 7);
  assert.equal(parsed.quantity.toString(), "3.5");
  assert.equal(parsed.notes, "move");

  assert.throws(
    () =>
      parsePositionTransferBody({
        toAccountId: 0,
        instrumentId: 7,
        quantity: 1,
      }),
    /toAccountId/,
  );
  assert.throws(
    () =>
      parsePositionTransferBody({
        toAccountId: 2,
        instrumentId: 7,
        quantity: 0,
      }),
    /quantity/,
  );
});
