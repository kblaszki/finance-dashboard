import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import type { Express } from "express";
import type { PrismaClient } from "@prisma/client";
import { utcDateFromYmd } from "../src/domain/fx";
import {
  createUserAndToken as createUserAndTokenHarness,
  registerAndLogin as registerAndLoginHarness,
  resetHttpSuite,
  startHttpSuite,
  stopHttpSuite,
  type HttpSuite,
} from "./httpHarness";

let suite: HttpSuite;
let prisma: PrismaClient;
let app: Express;

test.before(async () => {
  suite = await startHttpSuite();
  prisma = suite.prisma;
  app = suite.app;
});

test.after(async () => {
  await stopHttpSuite(suite);
});

test.beforeEach(async () => {
  await resetHttpSuite(suite);
});

async function seedBrokerSell(userId: number, accountType = "BROKERAGE") {
  const instrument = await prisma.instrument.create({
    data: {
      symbol: "AAA",
      name: "Aaa Corp",
      currency: "PLN",
      assetClass: "STOCK",
      provider: "twelve_data",
      providerSymbol: `AAA-${accountType}`,
      allowlisted: true,
    },
  });
  const account = await prisma.account.create({
    data: {
      userId,
      accountType,
      name: `Acct ${accountType}`,
      currency: "PLN",
      cashBalance: 1_000_000,
      openingBalance: 1_000_000,
    },
  });
  const buy = await prisma.assetTrade.create({
    data: {
      accountId: account.id,
      instrumentId: instrument.id,
      side: "BUY",
      quantity: 10,
      unitPrice: 100,
      commission: 2,
      currency: "PLN",
      occurredAt: utcDateFromYmd("2025-01-10"),
    },
  });
  const holding = await prisma.holding.create({
    data: {
      accountId: account.id,
      instrumentId: instrument.id,
      quantity: 0,
    },
  });
  const lot = await prisma.lot.create({
    data: {
      holdingId: holding.id,
      openTradeId: buy.id,
      openedAt: buy.occurredAt,
      quantityOpen: 0,
      quantityClosed: 10,
      unitCost: 100,
      commissionOpen: 0,
    },
  });
  const sell = await prisma.assetTrade.create({
    data: {
      accountId: account.id,
      instrumentId: instrument.id,
      side: "SELL",
      quantity: 10,
      unitPrice: 120,
      commission: 3,
      currency: "PLN",
      occurredAt: utcDateFromYmd("2025-06-15"),
    },
  });
  await prisma.lotClose.create({
    data: {
      lotId: lot.id,
      tradeId: sell.id,
      quantity: 10,
      commissionAllocated: 2,
    },
  });
  return { account, sell, instrument };
}

test("GET PIT-38 includes brokerage sell and excludes IKE", async () => {
  const { token, userId } = await createUserAndTokenHarness(suite);
  await seedBrokerSell(userId, "BROKERAGE");
  await seedBrokerSell(userId, "IKE");

  const res = await request(app)
    .get("/api/tax/2025/pit38?mode=live")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.rulesetVersion, "pl-tax-2025.11");
  assert.equal(res.body.sells.length, 1);
  assert.ok(res.body.belka);
  assert.equal(res.body.belka.basePln, 0);
  assert.equal(res.body.exclusions.length, 1);
  assert.equal(res.body.exclusions[0].accountType, "IKE");
  // proceeds 1200 − cost 1000 − openComm 2 − sellComm 3 = 195
  assert.equal(res.body.totals.realizedPnlPln, 195);
  assert.equal(res.body.totals.taxDuePln, 37.05);
  assert.match(String(res.body.disclaimer), /not legal advice/i);
});

test("loss carryforward CRUD applies into PIT-38 taxable gain", async () => {
  const { token, userId } = await createUserAndTokenHarness(suite);
  await seedBrokerSell(userId, "BROKERAGE");
  // realized 195; create 2024 loss original 100 remaining 100 → max 50 applied
  const created = await request(app)
    .post("/api/tax/loss-carryforwards")
    .set("Authorization", `Bearer ${token}`)
    .send({ originYear: 2024, originalAmountPln: 100, remainingAmountPln: 100 });
  assert.equal(created.status, 201);

  const report = await request(app)
    .get("/api/tax/2025/pit38?mode=live")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(report.status, 200);
  assert.equal(report.body.totals.realizedPnlPln, 195);
  assert.equal(report.body.totals.carryforwardAppliedPln, 50);
  assert.equal(report.body.totals.taxableGainPln, 145);
  assert.equal(report.body.totals.taxDuePln, 27.55);
  assert.deepEqual(report.body.carryforwardApplications, [
    { originYear: 2024, amountPln: 50 },
  ]);

  const list = await request(app)
    .get("/api/tax/loss-carryforwards")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(list.status, 200);
  assert.equal(list.body.length, 1);

  const del = await request(app)
    .delete(`/api/tax/loss-carryforwards/${created.body.id}`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(del.status, 204);
});

test("duplicate loss carryforward originYear returns 409", async () => {
  const { token } = await createUserAndTokenHarness(suite);
  const first = await request(app)
    .post("/api/tax/loss-carryforwards")
    .set("Authorization", `Bearer ${token}`)
    .send({ originYear: 2023, originalAmountPln: 50 });
  assert.equal(first.status, 201);
  const dup = await request(app)
    .post("/api/tax/loss-carryforwards")
    .set("Authorization", `Bearer ${token}`)
    .send({ originYear: 2023, originalAmountPln: 10 });
  assert.equal(dup.status, 409, dup.text);
});

test("pre-sell simulator dry-runs FIFO without writing trades", async () => {
  const { token, userId } = await createUserAndTokenHarness(suite);
  const { account, instrument } = await seedBrokerSell(userId, "BROKERAGE");
  // seedBrokerSell closes all qty — open a fresh lot for sim
  const buy = await prisma.assetTrade.create({
    data: {
      accountId: account.id,
      instrumentId: instrument.id,
      side: "BUY",
      quantity: 4,
      unitPrice: 100,
      commission: 0,
      currency: "PLN",
      occurredAt: utcDateFromYmd("2025-07-01"),
    },
  });
  const holding = await prisma.holding.findFirstOrThrow({
    where: { accountId: account.id, instrumentId: instrument.id },
  });
  await prisma.holding.update({
    where: { id: holding.id },
    data: { quantity: 4 },
  });
  await prisma.lot.create({
    data: {
      holdingId: holding.id,
      openTradeId: buy.id,
      openedAt: buy.occurredAt,
      quantityOpen: 4,
      quantityClosed: 0,
      unitCost: 100,
      commissionOpen: 0,
    },
  });

  const beforeCount = await prisma.assetTrade.count({
    where: { accountId: account.id },
  });
  const res = await request(app)
    .post("/api/tax/pre-sell-simulator")
    .set("Authorization", `Bearer ${token}`)
    .send({
      accountId: account.id,
      instrumentId: instrument.id,
      quantity: 2,
      unitPrice: 130,
      commission: 1,
      occurredAt: "2025-08-01T12:00:00.000Z",
    });
  assert.equal(res.status, 200);
  assert.equal(res.body.quantity, 2);
  assert.equal(res.body.realizedPnl, 59);
  assert.equal(res.body.incrementalTaxPln, 11.21);
  const afterCount = await prisma.assetTrade.count({
    where: { accountId: account.id },
  });
  assert.equal(afterCount, beforeCount);
});

test("Belka categories map INCOME cash into PIT-38 belka section", async () => {
  const { token, userId } = await createUserAndTokenHarness(suite);
  const cat = await prisma.category.create({
    data: {
      userId,
      name: "Interest credit",
      nameKey: "0:interest credit",
      ledgerType: "INCOME",
    },
  });
  const expense = await prisma.category.create({
    data: {
      userId,
      name: "Food",
      nameKey: "0:food",
      ledgerType: "EXPENSE",
    },
  });
  const cash = await prisma.account.create({
    data: {
      userId,
      accountType: "CASH",
      name: "Bank",
      currency: "PLN",
      cashBalance: 50_000,
      openingBalance: 0,
    },
  });
  const ike = await prisma.account.create({
    data: {
      userId,
      accountType: "IKE",
      name: "IKE cash",
      currency: "PLN",
      cashBalance: 10_000,
      openingBalance: 0,
    },
  });
  await prisma.cashTransaction.create({
    data: {
      accountId: cash.id,
      type: "INCOME",
      amount: 20_000,
      occurredAt: utcDateFromYmd("2025-04-10"),
      categoryId: cat.id,
      description: "bank interest",
    },
  });
  await prisma.cashTransaction.create({
    data: {
      accountId: ike.id,
      type: "INCOME",
      amount: 5_000,
      occurredAt: utcDateFromYmd("2025-05-10"),
      categoryId: cat.id,
      description: "wrapper interest",
    },
  });

  const bad = await request(app)
    .put("/api/tax/belka-categories")
    .set("Authorization", `Bearer ${token}`)
    .send({ categoryIds: [expense.id] });
  assert.equal(bad.status, 400);

  const put = await request(app)
    .put("/api/tax/belka-categories")
    .set("Authorization", `Bearer ${token}`)
    .send({ categoryIds: [cat.id] });
  assert.equal(put.status, 200);
  assert.equal(put.body.length, 1);
  assert.equal(put.body[0].categoryId, cat.id);

  const report = await request(app)
    .get("/api/tax/2025/pit38?mode=live")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(report.status, 200);
  assert.equal(report.body.belka.basePln, 200);
  assert.equal(report.body.belka.taxDuePln, 38);
  assert.equal(report.body.belka.rows.length, 1);
  assert.equal(report.body.belka.exclusions.length, 1);
  assert.equal(report.body.belka.exclusions[0].accountType, "IKE");

  const csv = await request(app)
    .get("/api/tax/2025/belka.csv")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(csv.status, 200);
  assert.match(csv.text, /cashTransactionId,/);
  assert.match(csv.text, /Interest credit/);
});

test("freeze PIT-38 snapshot and detect stale after trade edit", async () => {
  const { token, userId } = await createUserAndTokenHarness(suite);
  const { sell } = await seedBrokerSell(userId, "BROKERAGE");

  const freeze = await request(app)
    .post("/api/tax/2025/pit38/freeze")
    .set("Authorization", `Bearer ${token}`)
    .send({});
  assert.equal(freeze.status, 201);
  assert.equal(freeze.body.mode, "frozen");

  const frozen = await request(app)
    .get("/api/tax/2025/pit38?mode=frozen")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(frozen.status, 200);
  assert.equal(frozen.body.stale, false);

  await prisma.assetTrade.update({
    where: { id: sell.id },
    data: { notes: "edited" },
  });

  const live = await request(app)
    .get("/api/tax/2025/pit38?mode=live")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(live.status, 200);
  assert.equal(live.body.stale, true);

  const csv = await request(app)
    .get("/api/tax/2025/pit38.csv")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(csv.status, 200);
  assert.match(csv.text, /tradeId,/);
  assert.match(csv.text, /AAA/);
});

test("GET tax overview aggregates PIT-38 and Belka with placeholders", async () => {
  const { token, userId } = await createUserAndTokenHarness(suite);
  await seedBrokerSell(userId, "BROKERAGE");

  const res = await request(app)
    .get("/api/tax/2025/overview?mode=live")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(res.status, 200, res.text);
  assert.equal(res.body.taxYear, 2025);
  assert.equal(res.body.pit38.sellCount, 1);
  assert.ok(typeof res.body.pit38.taxDuePln === "number");
  assert.ok(res.body.pitZg);
  assert.equal(res.body.pitZg.basePln, 0);
  assert.ok(Array.isArray(res.body.placeholders));
  assert.ok(res.body.cryptoPit);
  assert.equal(res.body.cryptoPit.sellCount, 0);
  assert.ok(res.body.rental);
  assert.equal(res.body.rental.accountCount, 0);
  assert.ok(res.body.wrappers);
  assert.equal(res.body.wrappers.contributionCount, 0);
  assert.ok(Array.isArray(res.body.placeholders));
  assert.equal(res.body.placeholders.length, 0);
});

test("GET tax overview mode=frozen fails closed without PIT/ZG freeze", async () => {
  const { token, userId } = await createUserAndTokenHarness(suite);
  await seedBrokerSell(userId, "BROKERAGE");

  const freezePit38 = await request(app)
    .post("/api/tax/2025/pit38/freeze")
    .set("Authorization", `Bearer ${token}`)
    .send({});
  assert.equal(freezePit38.status, 201);

  const missing = await request(app)
    .get("/api/tax/2025/overview?mode=frozen")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(missing.status, 404, missing.text);

  const freezeZg = await request(app)
    .post("/api/tax/2025/pit-zg/freeze")
    .set("Authorization", `Bearer ${token}`)
    .send({});
  assert.equal(freezeZg.status, 201);
  const freezeCrypto = await request(app)
    .post("/api/tax/2025/crypto-pit/freeze")
    .set("Authorization", `Bearer ${token}`)
    .send({});
  assert.equal(freezeCrypto.status, 201);

  const ok = await request(app)
    .get("/api/tax/2025/overview?mode=frozen")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(ok.status, 200, ok.text);
  assert.equal(ok.body.mode, "frozen");
  assert.equal(ok.body.pitZg.frozenAt != null, true);
  assert.equal(ok.body.cryptoPit.frozenAt != null, true);
});

test("wrapper events CRUD and overview year summary", async () => {
  const { token, userId } = await createUserAndTokenHarness(suite);
  const ike = await prisma.account.create({
    data: {
      userId,
      accountType: "IKE",
      name: "IKE main",
      currency: "PLN",
      cashBalance: 0,
      openingBalance: 0,
    },
  });
  const created = await request(app)
    .post("/api/tax/wrapper-events")
    .set("Authorization", `Bearer ${token}`)
    .send({
      accountId: ike.id,
      kind: "CONTRIBUTION",
      amount: 100,
      occurredAt: "2025-04-01",
    });
  assert.equal(created.status, 201, created.text);
  assert.equal(created.body.kind, "CONTRIBUTION");
  assert.equal(created.body.amount, 100);

  const list = await request(app)
    .get("/api/tax/wrapper-events")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(list.status, 200);
  assert.equal(list.body.length, 1);

  const overview = await request(app)
    .get("/api/tax/2025/overview?mode=live")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(overview.status, 200);
  assert.equal(overview.body.wrappers.contributionPln, 100);
  assert.equal(overview.body.wrappers.contributionCount, 1);

  const del = await request(app)
    .delete(`/api/tax/wrapper-events/${created.body.id}`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(del.status, 204);
});

test("PIT/ZG groups foreign INCOME by country and excludes IKE", async () => {
  const { token, userId } = await createUserAndTokenHarness(suite);
  const bank = await prisma.account.create({
    data: {
      userId,
      accountType: "BANK",
      name: "Bank PLN",
      currency: "PLN",
      cashBalance: 0,
      openingBalance: 0,
    },
  });
  const ike = await prisma.account.create({
    data: {
      userId,
      accountType: "IKE",
      name: "IKE",
      currency: "PLN",
      cashBalance: 0,
      openingBalance: 0,
    },
  });
  await prisma.cashTransaction.createMany({
    data: [
      {
        accountId: bank.id,
        type: "INCOME",
        amount: 10_000,
        occurredAt: utcDateFromYmd("2025-03-10"),
        description: "DE div",
        sourceCountry: "DE",
      },
      {
        accountId: bank.id,
        type: "INCOME",
        amount: 5_000,
        occurredAt: utcDateFromYmd("2025-04-10"),
        description: "US div",
        sourceCountry: "US",
      },
      {
        accountId: bank.id,
        type: "INCOME",
        amount: 2_000,
        occurredAt: utcDateFromYmd("2025-05-10"),
        description: "PL local",
        sourceCountry: "PL",
      },
      {
        accountId: bank.id,
        type: "INCOME",
        amount: 3_000,
        occurredAt: utcDateFromYmd("2025-06-10"),
        description: "no country",
        sourceCountry: null,
      },
      {
        accountId: ike.id,
        type: "INCOME",
        amount: 9_000,
        occurredAt: utcDateFromYmd("2025-07-10"),
        description: "IKE foreign",
        sourceCountry: "DE",
      },
    ],
  });

  const res = await request(app)
    .get("/api/tax/2025/pit-zg")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(res.status, 200, res.text);
  assert.equal(res.body.taxYear, 2025);
  assert.equal(res.body.basePln, 150);
  assert.equal(res.body.rows.length, 2);
  assert.equal(res.body.unassignedIncomeCount, 1);
  assert.deepEqual(
    res.body.byCountry.map((r: { country: string; amountPln: number }) => ({
      country: r.country,
      amountPln: r.amountPln,
    })),
    [
      { country: "DE", amountPln: 100 },
      { country: "US", amountPln: 50 },
    ],
  );

  const overview = await request(app)
    .get("/api/tax/2025/overview?mode=live")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(overview.status, 200);
  assert.equal(overview.body.pitZg.basePln, 150);
  assert.equal(overview.body.pitZg.unassignedIncomeCount, 1);
  assert.equal(overview.body.pitZg.rowCount, 2);

  const csv = await request(app)
    .get("/api/tax/2025/pit-zg.csv")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(csv.status, 200);
  assert.match(csv.text, /cashTransactionId,country/);
  assert.match(csv.text, /DE/);
  assert.match(csv.text, /US/);

  const freeze = await request(app)
    .post("/api/tax/2025/pit-zg/freeze")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(freeze.status, 201, freeze.text);
  assert.equal(freeze.body.mode, "frozen");
  assert.equal(freeze.body.stale, false);
  assert.equal(freeze.body.basePln, 150);

  await prisma.cashTransaction.create({
    data: {
      accountId: bank.id,
      type: "INCOME",
      amount: 1_000,
      occurredAt: utcDateFromYmd("2025-08-10"),
      description: "new DE",
      sourceCountry: "DE",
    },
  });

  const liveAfter = await request(app)
    .get("/api/tax/2025/pit-zg?mode=live")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(liveAfter.status, 200);
  assert.equal(liveAfter.body.stale, true);
  assert.equal(liveAfter.body.basePln, 160);

  const frozen = await request(app)
    .get("/api/tax/2025/pit-zg?mode=frozen")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(frozen.status, 200);
  assert.equal(frozen.body.basePln, 150);
  assert.equal(frozen.body.stale, true);
});

test("rental helper aggregates REAL_ESTATE cash by year", async () => {
  const { token, userId } = await createUserAndTokenHarness(suite);
  const acct = await prisma.account.create({
    data: {
      userId,
      accountType: "REAL_ESTATE",
      name: "Flat",
      currency: "PLN",
      cashBalance: 0,
      openingBalance: 0,
      rentalTaxMethod: "RYCZALT",
    },
  });
  await prisma.cashTransaction.createMany({
    data: [
      {
        accountId: acct.id,
        type: "INCOME",
        amount: 20_000,
        occurredAt: utcDateFromYmd("2025-02-01"),
        description: "rent",
      },
      {
        accountId: acct.id,
        type: "EXPENSE",
        amount: 5_000,
        occurredAt: utcDateFromYmd("2025-03-01"),
        description: "repair",
      },
    ],
  });

  const res = await request(app)
    .get("/api/tax/2025/rental")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(res.status, 200, res.text);
  assert.equal(res.body.incomePln, 200);
  assert.equal(res.body.expensePln, 50);
  assert.equal(res.body.netPln, 150);
  assert.equal(res.body.byAccount[0].method, "RYCZALT");

  const overview = await request(app)
    .get("/api/tax/2025/overview?mode=live")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(overview.body.rental.netPln, 150);
});

test("crypto PIT aggregates CRYPTO account sells separately from PIT-38", async () => {
  const { token, userId } = await createUserAndTokenHarness(suite);
  const instrument = await prisma.instrument.create({
    data: {
      symbol: "BTC",
      name: "Bitcoin",
      currency: "PLN",
      assetClass: "STOCK",
      provider: "manual",
      providerSymbol: "BTC-PLN",
      allowlisted: true,
    },
  });
  const account = await prisma.account.create({
    data: {
      userId,
      accountType: "CRYPTO",
      name: "Crypto wallet",
      currency: "PLN",
      cashBalance: 1_000_000,
      openingBalance: 1_000_000,
    },
  });
  const buy = await prisma.assetTrade.create({
    data: {
      accountId: account.id,
      instrumentId: instrument.id,
      side: "BUY",
      quantity: 1,
      unitPrice: 100,
      commission: 0,
      currency: "PLN",
      occurredAt: utcDateFromYmd("2025-01-10"),
    },
  });
  const holding = await prisma.holding.create({
    data: {
      accountId: account.id,
      instrumentId: instrument.id,
      quantity: 0,
    },
  });
  const lot = await prisma.lot.create({
    data: {
      holdingId: holding.id,
      openTradeId: buy.id,
      openedAt: buy.occurredAt,
      quantityOpen: 0,
      quantityClosed: 1,
      unitCost: 100,
      commissionOpen: 0,
    },
  });
  const sell = await prisma.assetTrade.create({
    data: {
      accountId: account.id,
      instrumentId: instrument.id,
      side: "SELL",
      quantity: 1,
      unitPrice: 150,
      commission: 0,
      currency: "PLN",
      occurredAt: utcDateFromYmd("2025-06-15"),
    },
  });
  await prisma.lotClose.create({
    data: {
      lotId: lot.id,
      tradeId: sell.id,
      quantity: 1,
      commissionAllocated: 0,
    },
  });

  const pit38 = await request(app)
    .get("/api/tax/2025/pit38?mode=live")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(pit38.status, 200);
  assert.equal(pit38.body.sells.length, 0);

  const crypto = await request(app)
    .get("/api/tax/2025/crypto-pit?mode=live")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(crypto.status, 200, crypto.text);
  assert.equal(crypto.body.sells.length, 1);
  assert.equal(crypto.body.basePln, 50);
  assert.equal(crypto.body.taxDuePln, 9.5);

  const overview = await request(app)
    .get("/api/tax/2025/overview?mode=live")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(overview.status, 200);
  assert.equal(overview.body.cryptoPit.sellCount, 1);
  assert.equal(overview.body.cryptoPit.basePln, 50);
});

test("PIT-38 derivatives notice flags non-equity assetClass", async () => {
  const { token, userId } = await createUserAndTokenHarness(suite);
  const instrument = await prisma.instrument.create({
    data: {
      symbol: "OPT1",
      name: "Demo Option",
      currency: "PLN",
      assetClass: "OPTION",
      provider: "twelve_data",
      providerSymbol: "OPT1.X",
      allowlisted: true,
    },
  });
  const account = await prisma.account.create({
    data: {
      userId,
      accountType: "BROKERAGE",
      name: "Deriv Broker",
      currency: "PLN",
      cashBalance: 0,
      openingBalance: 0,
    },
  });
  await prisma.holding.create({
    data: {
      accountId: account.id,
      instrumentId: instrument.id,
      quantity: 1,
    },
  });

  const res = await request(app)
    .get("/api/tax/2025/pit38?mode=live")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.derivativesNotice.show, true);
  assert.ok(
    res.body.derivativesNotice.instruments.some(
      (i: { symbol: string }) => i.symbol === "OPT1",
    ),
  );

  const overview = await request(app)
    .get("/api/tax/2025/overview?mode=live")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(overview.status, 200);
  assert.equal(overview.body.derivativesNotice.show, true);
});

test("tax checklist lists defaults and toggles done", async () => {
  const { token } = await createUserAndTokenHarness(suite);

  const list = await request(app)
    .get("/api/tax/2025/checklist")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(list.status, 200);
  assert.equal(list.body.taxYear, 2025);
  assert.equal(list.body.items.length, 4);
  assert.equal(list.body.items.every((i: { done: boolean }) => !i.done), true);

  const patch = await request(app)
    .patch("/api/tax/2025/checklist/review_pit38")
    .set("Authorization", `Bearer ${token}`)
    .send({ done: true });
  assert.equal(patch.status, 200);
  assert.equal(patch.body.itemKey, "review_pit38");
  assert.equal(patch.body.done, true);

  const list2 = await request(app)
    .get("/api/tax/2025/checklist")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(list2.status, 200);
  const row = list2.body.items.find(
    (i: { itemKey: string }) => i.itemKey === "review_pit38",
  );
  assert.equal(row.done, true);

  const bad = await request(app)
    .patch("/api/tax/2025/checklist/not_a_key")
    .set("Authorization", `Bearer ${token}`)
    .send({ done: true });
  assert.equal(bad.status, 400);
});

test("tax mutators return 404 for foreign-user resources (IDOR)", async () => {
  const owner = await createUserAndTokenHarness(suite);
  const foreignToken = await registerAndLoginHarness(
    suite,
    "tax-idor@test.local",
    "taxidor",
    "testpass123",
  );

  const cf = await request(app)
    .post("/api/tax/loss-carryforwards")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ originYear: 2022, originalAmountPln: 100 });
  assert.equal(cf.status, 201, cf.text);

  const foreignList = await request(app)
    .get("/api/tax/loss-carryforwards")
    .set("Authorization", `Bearer ${foreignToken}`);
  assert.equal(foreignList.status, 200);
  assert.equal(foreignList.body.length, 0);

  const cfPatch = await request(app)
    .patch(`/api/tax/loss-carryforwards/${cf.body.id}`)
    .set("Authorization", `Bearer ${foreignToken}`)
    .send({ remainingAmountPln: 1 });
  assert.equal(cfPatch.status, 404);

  const cfDel = await request(app)
    .delete(`/api/tax/loss-carryforwards/${cf.body.id}`)
    .set("Authorization", `Bearer ${foreignToken}`);
  assert.equal(cfDel.status, 404);

  const ike = await prisma.account.create({
    data: {
      userId: owner.userId,
      accountType: "IKE",
      name: "IKE owner",
      currency: "PLN",
      cashBalance: 0,
      openingBalance: 0,
    },
  });
  const wrap = await request(app)
    .post("/api/tax/wrapper-events")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({
      accountId: ike.id,
      kind: "CONTRIBUTION",
      amount: 100,
      occurredAt: "2025-06-01",
    });
  assert.equal(wrap.status, 201, wrap.text);

  const wrapDel = await request(app)
    .delete(`/api/tax/wrapper-events/${wrap.body.id}`)
    .set("Authorization", `Bearer ${foreignToken}`);
  assert.equal(wrapDel.status, 404);

  const ownerCat = await prisma.category.create({
    data: {
      userId: owner.userId,
      name: "Owner interest",
      nameKey: "owner interest",
      ledgerType: "INCOME",
    },
  });
  const belkaOwner = await request(app)
    .put("/api/tax/belka-categories")
    .set("Authorization", `Bearer ${owner.token}`)
    .send({ categoryIds: [ownerCat.id] });
  assert.equal(belkaOwner.status, 200, belkaOwner.text);

  const belkaIdor = await request(app)
    .put("/api/tax/belka-categories")
    .set("Authorization", `Bearer ${foreignToken}`)
    .send({ categoryIds: [ownerCat.id] });
  assert.equal(belkaIdor.status, 400);

  const ownerFreeze = await request(app)
    .post("/api/tax/2025/pit38/freeze")
    .set("Authorization", `Bearer ${owner.token}`);
  assert.equal(ownerFreeze.status, 201, ownerFreeze.text);

  const foreignFrozen = await request(app)
    .get("/api/tax/2025/pit38?mode=frozen")
    .set("Authorization", `Bearer ${foreignToken}`);
  assert.equal(foreignFrozen.status, 404);
});
