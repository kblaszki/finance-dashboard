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

async function seedTwoBrokerages(userId: number) {
  const instrument = await prisma.instrument.create({
    data: {
      symbol: "XFR",
      name: "Transfer Co",
      currency: "PLN",
      assetClass: "STOCK",
      provider: "twelve_data",
      providerSymbol: "XFR.X",
      allowlisted: true,
    },
  });
  const from = await prisma.account.create({
    data: {
      userId,
      accountType: "BROKERAGE",
      name: "Broker From",
      currency: "PLN",
      cashBalance: 1_000_000,
      openingBalance: 1_000_000,
    },
  });
  const to = await prisma.account.create({
    data: {
      userId,
      accountType: "BROKERAGE",
      name: "Broker To",
      currency: "PLN",
      cashBalance: 500_000,
      openingBalance: 500_000,
    },
  });
  const buy = await prisma.assetTrade.create({
    data: {
      accountId: from.id,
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
      accountId: from.id,
      instrumentId: instrument.id,
      quantity: 10,
    },
  });
  await prisma.lot.create({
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
  return { from, to, instrument, holding, buy };
}

test("position transfers IDOR returns 404 for foreign account", async () => {
  const owner = await createUserAndTokenHarness(suite);
  const foreignToken = await registerAndLoginHarness(
    suite,
    "xfer-foreign@test.local",
    "xferforeign",
    "testpass123",
  );
  const { from, to, instrument } = await seedTwoBrokerages(owner.userId);

  const list = await request(app)
    .get(`/api/accounts/${from.id}/position-transfers`)
    .set("Authorization", `Bearer ${foreignToken}`);
  assert.equal(list.status, 404);

  const create = await request(app)
    .post(`/api/accounts/${from.id}/position-transfers`)
    .set("Authorization", `Bearer ${foreignToken}`)
    .send({
      toAccountId: to.id,
      instrumentId: instrument.id,
      quantity: 1,
    });
  assert.equal(create.status, 404);
});

test("position transfer moves FIFO lots without creating a SELL", async () => {
  const { token, userId } = await createUserAndTokenHarness(suite);
  const { from, to, instrument } = await seedTwoBrokerages(userId);

  const beforeSells = await prisma.assetTrade.count({
    where: { side: "SELL" },
  });

  const res = await request(app)
    .post(`/api/accounts/${from.id}/position-transfers`)
    .set("Authorization", `Bearer ${token}`)
    .send({
      toAccountId: to.id,
      instrumentId: instrument.id,
      quantity: 4,
      notes: "move to other broker",
    });

  assert.equal(res.status, 201, res.text);
  assert.equal(res.body.fromAccountId, from.id);
  assert.equal(res.body.toAccountId, to.id);
  assert.equal(res.body.quantity, 4);
  assert.equal(res.body.instrumentSymbol, "XFR");

  const afterSells = await prisma.assetTrade.count({
    where: { side: "SELL" },
  });
  assert.equal(afterSells, beforeSells);

  const sourceHolding = await prisma.holding.findUniqueOrThrow({
    where: {
      accountId_instrumentId: {
        accountId: from.id,
        instrumentId: instrument.id,
      },
    },
  });
  assert.equal(Number(sourceHolding.quantity), 6);

  const destHolding = await prisma.holding.findUniqueOrThrow({
    where: {
      accountId_instrumentId: {
        accountId: to.id,
        instrumentId: instrument.id,
      },
    },
  });
  assert.equal(Number(destHolding.quantity), 4);

  const destLots = await prisma.lot.findMany({
    where: { holdingId: destHolding.id, quantityOpen: { gt: 0 } },
  });
  assert.equal(destLots.length, 1);
  assert.equal(Number(destLots[0]!.unitCost), 100);
  assert.equal(destLots[0]!.openTradeId, null);
  assert.equal(Number(destLots[0]!.commissionOpen), 0.8);
  assert.equal(
    destLots[0]!.openedAt.toISOString(),
    utcDateFromYmd("2025-01-10").toISOString(),
  );

  const list = await request(app)
    .get(`/api/accounts/${to.id}/position-transfers`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(list.status, 200);
  assert.equal(list.body.length, 1);
  assert.equal(list.body[0].id, res.body.id);
});

test("position transfer rejects IKE and same account", async () => {
  const { token, userId } = await createUserAndTokenHarness(suite);
  const { from, instrument } = await seedTwoBrokerages(userId);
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

  const toIke = await request(app)
    .post(`/api/accounts/${from.id}/position-transfers`)
    .set("Authorization", `Bearer ${token}`)
    .send({
      toAccountId: ike.id,
      instrumentId: instrument.id,
      quantity: 1,
    });
  assert.equal(toIke.status, 400);

  const same = await request(app)
    .post(`/api/accounts/${from.id}/position-transfers`)
    .set("Authorization", `Bearer ${token}`)
    .send({
      toAccountId: from.id,
      instrumentId: instrument.id,
      quantity: 1,
    });
  assert.equal(same.status, 400);
});
