import assert from "node:assert/strict";
import test from "node:test";
import { pitZgCsv, type PitZgSection } from "./pitZg";

test("pitZgCsv emits header and rows", () => {
  const section: PitZgSection = {
    taxYear: 2025,
    rulesetVersion: "pl-tax-2025.8",
    basePln: 100,
    rows: [
      {
        cashTransactionId: 1,
        accountId: 2,
        accountName: "Bank",
        accountType: "BANK",
        country: "DE",
        occurredAt: "2025-06-01T00:00:00.000Z",
        warsawDate: "2025-06-01",
        amount: 100,
        currency: "PLN",
        amountPln: 100,
        fxAsOfYmd: null,
        description: "Dividend, DE",
      },
    ],
    byCountry: [{ country: "DE", amountPln: 100, count: 1 }],
    unassignedIncomeCount: 0,
    ratesUsed: [],
    mode: "live",
    stale: false,
    frozenAt: null,
  };
  const csv = pitZgCsv(section);
  assert.match(csv, /^cashTransactionId,country,/);
  assert.match(csv, /DE/);
  assert.match(csv, /Dividend/);
});
