import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import type { Express } from "express";
import type { PrismaClient } from "@prisma/client";
import { INSTRUMENT_PROVIDER_TWELVE_DATA } from "../src/domain/instruments";
import { TROY_OUNCE_GRAMS } from "../src/domain/metalValuation";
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

async function createUserAndToken(): Promise<{ token: string; userId: number }> {
  return createUserAndTokenHarness(suite);
}

async function seedGoldPriceAndUsdFx(closeUsd = 2000) {
  const instrument = await prisma.instrument.create({
    data: {
      symbol: "GC=F",
      name: "Gold Futures",
      exchange: "COMEX",
      currency: "USD",
      assetClass: "COMMODITY",
      provider: INSTRUMENT_PROVIDER_TWELVE_DATA,
      providerSymbol: "GC=F",
      allowlisted: true,
    },
  });
  const asOfDate = new Date(Date.UTC(2026, 0, 15));
  await prisma.instrumentValuation.create({
    data: {
      instrumentId: instrument.id,
      asOfDate,
      close: closeUsd,
      source: "yahoo",
    },
  });
  await prisma.fxRateDaily.create({
    data: {
      currency: "USD",
      rateDate: asOfDate,
      mid: 4,
    },
  });
}

function sampleBody(overrides: Record<string, unknown> = {}) {
  return {
    metal: "GOLD",
    form: "BULLION_BAR",
    quantity: 1,
    unitMassGrams: TROY_OUNCE_GRAMS,
    purity: 0.9999,
    purchasedAt: "2025-06-01T00:00:00.000Z",
    unitCost: 7000,
    costCurrency: "PLN",
    ...overrides,
  };
}

test("metal positions require PRECIOUS_METAL account", async () => {
  const { token } = await createUserAndToken();
  const bank = await request(app)
    .post("/api/accounts")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Bank", accountType: "BANK", currency: "PLN" });
  assert.equal(bank.status, 201);

  const badType = await request(app)
    .post(`/api/accounts/${bank.body.id}/metal-positions`)
    .set("Authorization", `Bearer ${token}`)
    .send(sampleBody());
  assert.equal(badType.status, 400);
});

test("metal positions CRUD + equity holdingsValue uses Yahoo MTM", async () => {
  await seedGoldPriceAndUsdFx(2000);
  const { token } = await createUserAndToken();
  const created = await request(app)
    .post("/api/accounts")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name: "Metals",
      accountType: "PRECIOUS_METAL",
      currency: "PLN",
      openingBalance: 100,
    });
  assert.equal(created.status, 201);
  const accountId = created.body.id as number;

  const post = await request(app)
    .post(`/api/accounts/${accountId}/metal-positions`)
    .set("Authorization", `Bearer ${token}`)
    .send(sampleBody());
  assert.equal(post.status, 201);
  assert.equal(post.body.metal, "GOLD");
  assert.equal(post.body.valuation.priceMissing, false);
  // ~0.9999 oz × $2000 × 4 PLN/USD ≈ 7999.2
  assert.ok(post.body.valuation.grossValueAccountCcy > 7900);
  assert.ok(post.body.valuation.grossValueAccountCcy < 8100);

  const list = await request(app)
    .get(`/api/accounts/${accountId}/metal-positions`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(list.status, 200);
  assert.equal(list.body.positions.length, 1);
  assert.equal(list.body.totals.priceMissing, false);

  const patch = await request(app)
    .patch(`/api/accounts/${accountId}/metal-positions/${post.body.id}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ quantity: 2 });
  assert.equal(patch.status, 200);
  assert.equal(patch.body.quantity, 2);

  const account = await request(app)
    .get(`/api/accounts/${accountId}`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(account.status, 200);
  assert.ok(account.body.holdingsValue > 15_000);
  assert.ok(account.body.totalEquity > 15_000);

  const nw = await request(app)
    .get("/api/statistics/net-worth")
    .query({ currency: "PLN" })
    .set("Authorization", `Bearer ${token}`);
  assert.equal(nw.status, 200);
  assert.ok(nw.body.byBucket.metal > 15_000);

  const del = await request(app)
    .delete(`/api/accounts/${accountId}/metal-positions/${post.body.id}`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(del.status, 204);
});

test("DELETE account returns 409 while metal positions exist, then 204 after delete", async () => {
  const { token } = await createUserAndToken();
  const created = await request(app)
    .post("/api/accounts")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name: "Vault Del",
      accountType: "PRECIOUS_METAL",
      currency: "PLN",
      openingBalance: 0,
    });
  assert.equal(created.status, 201);
  const accountId = created.body.id as number;

  const post = await request(app)
    .post(`/api/accounts/${accountId}/metal-positions`)
    .set("Authorization", `Bearer ${token}`)
    .send(sampleBody());
  assert.equal(post.status, 201);

  const blocked = await request(app)
    .delete(`/api/accounts/${accountId}`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(blocked.status, 409);
  assert.match(String(blocked.body.error), /metal positions/i);

  const delPos = await request(app)
    .delete(`/api/accounts/${accountId}/metal-positions/${post.body.id}`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(delPos.status, 204);

  const delAccount = await request(app)
    .delete(`/api/accounts/${accountId}`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(delAccount.status, 204);
});

test("metal positions IDOR returns 404 for foreign account", async () => {
  const owner = await createUserAndToken();
  const strangerToken = await registerAndLoginHarness(
    suite,
    "other-metals@test.local",
    "othermetals",
    "testpass123",
  );
  const account = await prisma.account.create({
    data: {
      userId: owner.userId,
      accountType: "PRECIOUS_METAL",
      name: "Vault",
      currency: "PLN",
      cashBalance: 0,
      openingBalance: 0,
    },
  });

  const list = await request(app)
    .get(`/api/accounts/${account.id}/metal-positions`)
    .set("Authorization", `Bearer ${strangerToken}`);
  assert.equal(list.status, 404);

  const post = await request(app)
    .post(`/api/accounts/${account.id}/metal-positions`)
    .set("Authorization", `Bearer ${strangerToken}`)
    .send(sampleBody());
  assert.equal(post.status, 404);

  const owned = await prisma.metalPosition.create({
    data: {
      accountId: account.id,
      metal: "GOLD",
      form: "BULLION_BAR",
      quantity: 1,
      unitMassGrams: TROY_OUNCE_GRAMS,
      purity: 0.9999,
      purchasedAt: new Date("2025-06-01T00:00:00.000Z"),
      unitCost: 7000,
      costCurrency: "PLN",
    },
  });

  const patch = await request(app)
    .patch(`/api/accounts/${account.id}/metal-positions/${owned.id}`)
    .set("Authorization", `Bearer ${strangerToken}`)
    .send({ quantity: 2 });
  assert.equal(patch.status, 404);

  const del = await request(app)
    .delete(`/api/accounts/${account.id}/metal-positions/${owned.id}`)
    .set("Authorization", `Bearer ${strangerToken}`);
  assert.equal(del.status, 404);
});
