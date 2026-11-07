import assert from "node:assert/strict";
import test from "node:test";
import {
  buildDerivativesNotice,
  isDerivativeLikeInstrument,
} from "./derivativesNotice";

test("isDerivativeLikeInstrument flags non STOCK/ETF assetClass", () => {
  const hit = isDerivativeLikeInstrument({
    assetClass: "INDEX",
    symbol: "SPX",
    name: "S&P 500",
  });
  assert.equal(hit.match, true);
  assert.match(hit.reason, /INDEX/);
});

test("isDerivativeLikeInstrument flags keyword in name", () => {
  const hit = isDerivativeLikeInstrument({
    assetClass: "STOCK",
    symbol: "FOO",
    name: "Acme Call Warrant 2030",
  });
  assert.equal(hit.match, true);
  assert.match(hit.reason, /WARRANT/i);
});

test("isDerivativeLikeInstrument accepts plain equity", () => {
  const hit = isDerivativeLikeInstrument({
    assetClass: "ETF",
    symbol: "VWCE",
    name: "Vanguard FTSE All-World",
  });
  assert.equal(hit.match, false);
});

test("buildDerivativesNotice dedupes and sets show", () => {
  const notice = buildDerivativesNotice([
    { id: 1, symbol: "A", name: "A", assetClass: "STOCK" },
    { id: 2, symbol: "OPT", name: "Option XYZ", assetClass: "STOCK" },
    { id: 2, symbol: "OPT", name: "Option XYZ", assetClass: "STOCK" },
  ]);
  assert.equal(notice.show, true);
  assert.equal(notice.instruments.length, 1);
  assert.equal(notice.instruments[0]!.instrumentId, 2);
});
