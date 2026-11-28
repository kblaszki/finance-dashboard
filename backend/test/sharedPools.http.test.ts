import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import type { Express } from "express";
import type { PrismaClient } from "@prisma/client";
import {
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

async function registerAndLogin(
  email: string,
  username: string,
  password: string,
): Promise<string> {
  return registerAndLoginHarness(suite, email, username, password);
}

test("shared pool includes child expenses, manual payments, and an equal settlement", async () => {
  const token = await registerAndLogin("pool@test.local", "pooluser", "password123");
  const other = await registerAndLogin("pool2@test.local", "pooluser2", "password123");

  const account = await request(app)
    .post("/api/accounts")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Checking", openingBalance: 10000, currency: "PLN" });
  assert.equal(account.status, 201);
  const accountId = account.body.id as number;
  const balanceBefore = account.body.cashBalance as number;

  const cats = await request(app)
    .get("/api/categories")
    .set("Authorization", `Bearer ${token}`);
  const housing = (cats.body as Array<{ id: number; name: string; ledgerType: string }>).find(
    (cat) => cat.name === "Housing",
  );
  const food = (cats.body as Array<{ id: number; name: string }>).find((cat) => cat.name === "Food");
  assert.ok(housing);
  assert.ok(food);

  const rent = await request(app)
    .post("/api/categories")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Rent", parentId: housing.id });
  assert.equal(rent.status, 201);

  const rentTx = await request(app)
    .post(`/api/accounts/${accountId}/transactions`)
    .set("Authorization", `Bearer ${token}`)
    .send({
      type: "EXPENSE",
      amount: 3000,
      categoryId: rent.body.id,
      description: "March rent",
      occurredAt: "2026-03-02",
    });
  assert.equal(rentTx.status, 201);

  const income = await request(app)
    .post(`/api/accounts/${accountId}/transactions`)
    .set("Authorization", `Bearer ${token}`)
    .send({ type: "INCOME", amount: 500, description: "refund", occurredAt: "2026-03-03" });
  assert.equal(income.status, 201);

  const groceries = await request(app)
    .post(`/api/accounts/${accountId}/transactions`)
    .set("Authorization", `Bearer ${token}`)
    .send({
      type: "EXPENSE",
      amount: 40,
      categoryId: food.id,
      occurredAt: "2026-03-04",
    });
  assert.equal(groceries.status, 201);

  const person = await request(app)
    .post("/api/shared-people")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Anna" });
  assert.equal(person.status, 201);

  const created = await request(app)
    .post("/api/shared-pools")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name: "Flat",
      currency: "PLN",
      shareMode: "EQUAL",
      rules: [{ kind: "CATEGORY", categoryId: housing.id }],
      members: [{ personId: person.body.id, weight: 1 }],
    });
  assert.equal(created.status, 201);
  assert.equal(created.body.ledgerLines.length, 1);
  assert.equal(created.body.ledgerLines[0].sourceAmount, 3000);
  assert.equal(created.body.summary.total, 3000);

  const paid = await request(app)
    .post(`/api/shared-pools/${created.body.id}/contributions`)
    .set("Authorization", `Bearer ${token}`)
    .send({
      personId: person.body.id,
      amount: 1000,
      occurredAt: "2026-03-15",
      note: "April rent",
    });
  assert.equal(paid.status, 201);

  const detail = await request(app)
    .get(`/api/shared-pools/${created.body.id}`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.summary.settlementReady, true);
  assert.equal(detail.body.summary.total, 4000);
  const you = detail.body.summary.people.find(
    (row: { personId: number | null }) => row.personId == null,
  );
  const anna = detail.body.summary.people.find(
    (row: { personId: number | null }) => row.personId === person.body.id,
  );
  assert.equal(you.paid, 3000);
  assert.equal(you.share, 2000);
  assert.equal(you.net, 1000);
  assert.equal(anna.paid, 1000);
  assert.equal(anna.net, -1000);
  assert.equal(detail.body.summary.settlements[0].fromName, "Anna");
  assert.equal(detail.body.summary.settlements[0].amount, 1000);

  const after = await request(app)
    .get(`/api/accounts/${accountId}`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(after.status, 200);
  assert.equal(after.body.cashBalance, balanceBefore - 3000 + 500 - 40);

  const foreign = await request(app)
    .get(`/api/shared-pools/${created.body.id}`)
    .set("Authorization", `Bearer ${other}`);
  assert.equal(foreign.status, 404);

  const foreignPay = await request(app)
    .post(`/api/shared-pools/${created.body.id}/contributions`)
    .set("Authorization", `Bearer ${other}`)
    .send({ personId: null, amount: 10, occurredAt: "2026-03-20" });
  assert.equal(foreignPay.status, 404);

  const foreignPerson = await request(app)
    .patch(`/api/shared-people/${person.body.id}`)
    .set("Authorization", `Bearer ${other}`)
    .send({ name: "Nope" });
  assert.equal(foreignPerson.status, 404);

  const inUse = await request(app)
    .delete(`/api/shared-people/${person.body.id}`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(inUse.status, 409);

  const people = await request(app)
    .get("/api/shared-people")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(people.status, 200);
  assert.equal(people.body.length, 1);

  const listed = await request(app)
    .get("/api/shared-pools")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(listed.status, 200);
  assert.equal(listed.body[0].name, "Flat");
  assert.equal(listed.body[0].yourNet, 1000);

  const renamed = await request(app)
    .patch(`/api/shared-pools/${created.body.id}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Flat 2026" });
  assert.equal(renamed.status, 200);
  assert.equal(renamed.body.name, "Flat 2026");

  const edited = await request(app)
    .patch(`/api/shared-pools/${created.body.id}/contributions/${paid.body.id}`)
    .set("Authorization", `Bearer ${token}`)
    .send({
      personId: person.body.id,
      amount: 1000,
      occurredAt: "2026-03-16",
      note: "April",
    });
  assert.equal(edited.status, 200);

  const cleared = await request(app)
    .put(`/api/shared-pools/${created.body.id}/transactions/${rentTx.body.id}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ amount: 1500 });
  assert.equal(cleared.status, 200);
  const reset = await request(app)
    .delete(`/api/shared-pools/${created.body.id}/transactions/${rentTx.body.id}`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(reset.status, 204);

  const removedPay = await request(app)
    .delete(`/api/shared-pools/${created.body.id}/contributions/${paid.body.id}`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(removedPay.status, 204);

  const removed = await request(app)
    .delete(`/api/shared-pools/${created.body.id}`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(removed.status, 204);
});

test("shared pool tag rules, partial amounts, and missing FX hold back settlement", async () => {
  const token = await registerAndLogin("trip@test.local", "tripuser", "password123");

  const pln = await request(app)
    .post("/api/accounts")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "PLN", openingBalance: 5000, currency: "PLN" });
  const eur = await request(app)
    .post("/api/accounts")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "EUR", openingBalance: 500, currency: "EUR" });
  assert.equal(pln.status, 201);
  assert.equal(eur.status, 201);

  const tag = await request(app)
    .post("/api/tags")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Greece" });
  assert.equal(tag.status, 201);

  const hotel = await request(app)
    .post(`/api/accounts/${eur.body.id}/transactions`)
    .set("Authorization", `Bearer ${token}`)
    .send({
      type: "EXPENSE",
      amount: 200,
      tagIds: [tag.body.id],
      description: "Hotel",
      occurredAt: "2026-07-01",
    });
  assert.equal(hotel.status, 201);

  const food = await request(app)
    .post(`/api/accounts/${pln.body.id}/transactions`)
    .set("Authorization", `Bearer ${token}`)
    .send({
      type: "EXPENSE",
      amount: 80,
      tagIds: [tag.body.id],
      description: "Dinner",
      occurredAt: "2026-07-02",
    });
  assert.equal(food.status, 201);

  const person = await request(app)
    .post("/api/shared-people")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: "Marek" });
  assert.equal(person.status, 201);

  const pool = await request(app)
    .post("/api/shared-pools")
    .set("Authorization", `Bearer ${token}`)
    .send({
      name: "Greece 2026",
      currency: "PLN",
      shareMode: "WEIGHTS",
      ownerWeight: 60,
      rules: [{ kind: "TAG", tagId: tag.body.id }],
      members: [{ personId: person.body.id, weight: 40 }],
    });
  assert.equal(pool.status, 201);
  assert.equal(pool.body.ledgerLines.length, 2);
  assert.equal(pool.body.summary.settlementReady, false);

  const partial = await request(app)
    .put(`/api/shared-pools/${pool.body.id}/transactions/${food.body.id}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ amount: 50 });
  assert.equal(partial.status, 200);

  const excluded = await request(app)
    .put(`/api/shared-pools/${pool.body.id}/transactions/${hotel.body.id}`)
    .set("Authorization", `Bearer ${token}`)
    .send({ excluded: true });
  assert.equal(excluded.status, 200);

  const ready = await request(app)
    .get(`/api/shared-pools/${pool.body.id}`)
    .set("Authorization", `Bearer ${token}`);
  assert.equal(ready.status, 200);
  assert.equal(ready.body.summary.settlementReady, true);
  assert.equal(ready.body.summary.total, 50);
  const you = ready.body.summary.people.find(
    (row: { personId: number | null }) => row.personId == null,
  );
  assert.equal(you.paid, 50);
  assert.equal(you.share, 30);
  const marek = ready.body.summary.people.find(
    (row: { name: string }) => row.name === "Marek",
  );
  assert.equal(marek.share, 20);
  assert.equal(marek.net, -20);

  const otherToken = await registerAndLogin("trip2@test.local", "tripuser2", "password123");
  const foreignTx = await request(app)
    .put(`/api/shared-pools/${pool.body.id}/transactions/${food.body.id}`)
    .set("Authorization", `Bearer ${otherToken}`)
    .send({ excluded: true });
  assert.equal(foreignTx.status, 404);
});
