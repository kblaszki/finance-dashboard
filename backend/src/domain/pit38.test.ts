import assert from "node:assert/strict";
import test from "node:test";
import { Prisma } from "@prisma/client";
import {
  fxWarsawYmd,
  pit38Csv,
  taxYearBoundsWarsaw,
  warsawYmd,
  ymdMinusOneCalendarDay,
} from "./pit38";
import { resolveTaxRuleset } from "./taxRuleset";
import { formatYmdUtc, utcDateFromYmd } from "./fx";
import { realizedPnl } from "./lots";

test("warsawYmd formats Europe/Warsaw calendar day", () => {
  // 2025-06-15 22:30 UTC → 2025-06-16 in Warsaw (CEST).
  const d = new Date("2025-06-15T22:30:00.000Z");
  assert.equal(warsawYmd(d), "2025-06-16");
});

test("ymdMinusOneCalendarDay is prior UTC calendar day", () => {
  const prev = ymdMinusOneCalendarDay("2025-01-01");
  assert.equal(formatYmdUtc(prev), "2024-12-31");
  assert.equal(formatYmdUtc(ymdMinusOneCalendarDay("2025-03-01")), "2025-02-28");
});

test("taxYearBoundsWarsaw is full calendar year", () => {
  assert.deepEqual(taxYearBoundsWarsaw(2025), {
    startYmd: "2025-01-01",
    endYmd: "2025-12-31",
  });
});

test("resolveTaxRuleset uses 19% and version pl-tax-YEAR.11", () => {
  const r = resolveTaxRuleset(2025);
  assert.equal(r.pit38Rate, 0.19);
  assert.equal(r.belkaRate, 0.19);
  assert.equal(r.rulesetVersion, "pl-tax-2025.11");
});

test("fxWarsawYmd prefers settlementDate when set", () => {
  const occurred = new Date("2025-06-15T12:00:00.000Z");
  const settle = new Date("2025-06-17T12:00:00.000Z");
  assert.equal(fxWarsawYmd(occurred, null), warsawYmd(occurred));
  assert.equal(fxWarsawYmd(occurred, settle), warsawYmd(settle));
});

test("FIFO realizedPnl feeds PIT-38 cost math", () => {
  const pnl = realizedPnl(
    [
      {
        lotId: 1,
        quantity: new Prisma.Decimal(10),
        unitCost: new Prisma.Decimal(100),
        commissionOpenShare: new Prisma.Decimal(2),
      },
    ],
    new Prisma.Decimal(120),
    new Prisma.Decimal(3),
  );
  // proceeds 1200 − cost 1000 − openComm 2 − sellComm 3 = 195
  assert.equal(pnl.toNumber(), 195);
});

test("pit38Csv emits header and taxable rows only", () => {
  const csv = pit38Csv({
    taxYear: 2025,
    rulesetVersion: "pl-tax-2025.11",
    disclaimer: "x",
    mode: "live",
    stale: false,
    frozenAt: null,
    totals: {
      proceedsPln: 100,
      costBasisPln: 80,
      sellCommissionPln: 1,
      realizedPnlPln: 19,
      taxableGainPln: 19,
      carryforwardAppliedPln: 0,
      taxDuePln: 3.61,
    },
    carryforwardApplications: [],
    belka: {
      basePln: 0,
      taxDuePln: 0,
      rows: [],
      exclusions: [],
      ratesUsed: [],
      categoryIds: [],
    },
    sells: [
      {
        tradeId: 9,
        accountId: 1,
        accountName: "Broker",
        accountType: "BROKERAGE",
        instrumentId: 2,
        symbol: "AAA",
        name: "Aaa",
        occurredAt: "2025-06-01T12:00:00.000Z",
        settlementDate: null,
        warsawTradeDate: "2025-06-01",
        quantity: 1,
        unitPrice: 100,
        commission: 1,
        currency: "PLN",
        proceeds: 100,
        costBasis: 80,
        sellCommission: 1,
        realizedPnl: 19,
        proceedsPln: 100,
        costBasisPln: 80,
        sellCommissionPln: 1,
        realizedPnlPln: 19,
        lotCloseCount: 1,
        fxAsOfYmd: null,
        fxMid: null,
      },
    ],
    exclusions: [],
    ratesUsed: [],
  });
  assert.match(csv, /^tradeId,/);
  assert.match(csv, /9,2025-06-01,,Broker,AAA/);
  assert.ok(utcDateFromYmd("2025-06-01"));
});
