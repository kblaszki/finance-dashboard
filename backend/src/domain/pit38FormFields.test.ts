import assert from "node:assert/strict";
import test from "node:test";
import { buildPit38Form, roundToFullZl } from "./pit38FormFields";

test("roundToFullZl half-up for non-negative", () => {
  assert.equal(roundToFullZl(10.49), 10);
  assert.equal(roundToFullZl(10.5), 11);
  assert.equal(roundToFullZl(0), 0);
});

test("buildPit38Form maps securities gain and CF into część C/D", () => {
  const form = buildPit38Form({
    taxYear: 2025,
    securities: {
      proceedsPln: 1000,
      costBasisPln: 700,
      sellCommissionPln: 50,
      realizedPnlPln: 250,
      carryforwardAppliedPln: 100,
    },
    crypto: { proceedsPln: 0, costsPln: 0 },
  });
  assert.equal(form.layoutWarning, null);
  const byPoz = new Map(
    form.rows.filter((r) => r.poz != null).map((r) => [r.poz!, r.amountPln]),
  );
  assert.equal(byPoz.get(20), 0);
  assert.equal(byPoz.get(22), 1000);
  assert.equal(byPoz.get(23), 750);
  assert.equal(byPoz.get(28), 250);
  assert.equal(byPoz.get(29), 0);
  assert.equal(byPoz.get(30), 100);
  assert.equal(byPoz.get(31), 150);
  assert.equal(byPoz.get(33), 29); // 150 * 0.19 = 28.5 → 29
  assert.equal(byPoz.get(35), 29);
  assert.equal(form.totalTaxDuePln, 29);
});

test("buildPit38Form securities loss fills poz 29 and zero tax", () => {
  const form = buildPit38Form({
    taxYear: 2025,
    securities: {
      proceedsPln: 100,
      costBasisPln: 200,
      sellCommissionPln: 10,
      realizedPnlPln: -110,
      carryforwardAppliedPln: 50,
    },
    crypto: { proceedsPln: 0, costsPln: 0 },
  });
  const byPoz = new Map(
    form.rows.filter((r) => r.poz != null).map((r) => [r.poz!, r.amountPln]),
  );
  assert.equal(byPoz.get(28), 0);
  assert.equal(byPoz.get(29), 110);
  assert.equal(byPoz.get(30), 0);
  assert.equal(byPoz.get(35), 0);
});

test("buildPit38Form crypto is independent of securities and sums taxes", () => {
  const form = buildPit38Form({
    taxYear: 2025,
    securities: {
      proceedsPln: 1000,
      costBasisPln: 0,
      sellCommissionPln: 0,
      realizedPnlPln: 1000,
      carryforwardAppliedPln: 0,
    },
    crypto: { proceedsPln: 500, costsPln: 100 },
  });
  const byPoz = new Map(
    form.rows.filter((r) => r.poz != null).map((r) => [r.poz!, r.amountPln]),
  );
  assert.equal(byPoz.get(35), 190); // 1000 * 19%
  assert.equal(byPoz.get(36), 500);
  assert.equal(byPoz.get(37), 100);
  assert.equal(byPoz.get(39), 400);
  assert.equal(byPoz.get(41), 400);
  assert.equal(byPoz.get(45), 76); // 400 * 0.19
  assert.equal(form.totalTaxDuePln, 266);
});

test("buildPit38Form warns when tax year differs from known layout", () => {
  const form = buildPit38Form({
    taxYear: 2026,
    securities: {
      proceedsPln: 0,
      costBasisPln: 0,
      sellCommissionPln: 0,
      realizedPnlPln: 0,
      carryforwardAppliedPln: 0,
    },
    crypto: { proceedsPln: 0, costsPln: 0 },
  });
  assert.match(String(form.layoutWarning), /2025/);
  assert.match(String(form.layoutWarning), /2026/);
});
