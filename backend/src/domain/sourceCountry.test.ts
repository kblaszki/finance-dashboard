import assert from "node:assert/strict";
import test from "node:test";
import {
  parseSourceCountry,
  sourceCountryForTxType,
} from "./sourceCountry";

test("parseSourceCountry accepts ISO-2 and nulls empty", () => {
  assert.equal(parseSourceCountry("de"), "DE");
  assert.equal(parseSourceCountry("US"), "US");
  assert.equal(parseSourceCountry(""), null);
  assert.equal(parseSourceCountry(null), null);
  assert.throws(() => parseSourceCountry("USA"), /sourceCountry/);
  assert.throws(() => parseSourceCountry("1"), /sourceCountry/);
});

test("sourceCountryForTxType clears non-INCOME", () => {
  assert.equal(sourceCountryForTxType("INCOME", "DE"), "DE");
  assert.equal(sourceCountryForTxType("EXPENSE", "DE"), null);
});
