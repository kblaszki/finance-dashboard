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

async function seedOpenLot(userId: number) {
  const instrument = await prisma.instrument.create({
    data: {
      symbol: "SPL",
      name: "Split Co",
      currency: "PLN",
      assetClass: "STOCK",
      provider: "twelve_data",
      providerSymbol: "SPL.X",
      allowlisted: true,
    },
  });
  const account = await prisma.account.create({
    data: {
      userId,
      accountType: "BROKERAGE",
      name: "Broker CA",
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
      commission: 0,
      currency: "PLN",
      occurredAt: utcDateFromYmd("2025-01-10"),
    },
  });
  const holding = await prisma.holding.create({
    data: {
      accountId: account.id,
      instrumentId: instrument.id,
      quantity: 10,
    },
  });
  const lot = await prisma.lot.create({
    data: {
      holdingId: holding.id,
      openTradeId: buy.id,
      openedAt: buy.occurredAt,
      quantityOpen: 10,
      quantityClosed: 0,
      unitCost: 100,
      commissionOpen: 2,
    },
  });
  return { account, instrument, holding, lot, buy };
}

test("corporate actions IDOR returns 404 for foreign account", async () => {
  const owner = await createUserAndTokenHarness(suite);
  const foreignToken = await registerAndLoginHarness(
    suite,
    "ca-foreign@test.local",
    "caforeign",
    "testpass123",
  );
  const { account, instrument } = await seedOpenLot(owner.userId);

  const list = await request(app)
    .get(`/api/accounts/${account.id}/corporate-actions`)
    .set("Authorization", `Bearer ${foreignToken}`);
  assert.equal(list.status, 404);

  const create = await request(app)
    .post(`/api/accounts/${account.id}/corporate-actions`)
    .set("Authorization", `Bearer ${foreignToken}`)
    .send({
      kind: "SPLIT",
      instrumentId: instrument.id,
      ratioNum: 2,
      ratioDen: 1,
      effectiveAt: "2025-06-01T12:00:00.000Z",
    });
  assert.equal(create.status, 404);
});

test("SPLIT scales open lots without creating a SELL trade", async () => {
  const { token, userId } = await createUserAndTokenHarness(suite);
  const { account, instrument, lot } = await seedOpenLot(userId);

  const beforeSells = await prisma.assetTrade.count({
    where: { accountId: account.id, side: "SELL" },
  });

  const res = await request(app)
    .post(`/api/accounts/${account.id}/corporate-actions`)
    .set("Authorization", `Bearer ${token}`)
    .send({
      kind: "SPLIT",
      instrumentId: instrument.id,
      ratioNum: 2,
      ratioDen: 1,
      effectiveAt: "2025-06-01T12:00:00.000Z",
      notes: "2-for-1",
    });
  assert.equal(res.status, 201);
  assert.equal(res.body.kind, "SPLIT");
  assert.equal(res.body.ratioNum, 2);
  assert.equal(res.body.ratioDen, 1);

  const updated = await prisma.lot.findUniqueOrThrow({ where: { id: lot.id } });
  assert.equal(Number(updated.quantityOpen), 20);
  assert.equal(Number(updated.unitCost), 50);
  assert.equal(Number(updated.commissionOpen), 2);

  const holding = await prisma.holding.findFirstOrThrow({
    where: { accountId: account.id, instrumentId: instrument.id },
  });
  assert.equal(Number(holding.quantity), 20);

  const afterSells = await prisma.assetTrade.count({
    where: { accountId: account.id, side: "SELL" },
  });
  assert.equal(afterSells, beforeSells);

  const list = await request(app)
    .get(`/api/accounts/${account.id}/corporate-actions`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(list.status, 200);
  assert.equal(list.body.length, 1);
  assert.equal(list.body[0].instrumentSymbol, "SPL");
});

test("MERGER_AUDIT records event without mutating lots", async () => {
  const { token, userId } = await createUserAndTokenHarness(suite);
  const { account, instrument, lot } = await seedOpenLot(userId);

  const res = await request(app)
    .post(`/api/accounts/${account.id}/corporate-actions`)
    .set("Authorization", `Bearer ${token}`)
    .send({
      kind: "MERGER_AUDIT",
      instrumentId: instrument.id,
      notes: "Acquired by FOO",
    });
  assert.equal(res.status, 201);
  assert.equal(res.body.kind, "MERGER_AUDIT");
  assert.equal(res.body.ratioNum, null);

  const unchanged = await prisma.lot.findUniqueOrThrow({
    where: { id: lot.id },
  });
  assert.equal(Number(unchanged.quantityOpen), 10);
  assert.equal(Number(unchanged.unitCost), 100);
});
