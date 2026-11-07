import assert from "node:assert/strict";
import test from "node:test";
import {
  assertChecklistItemKey,
  parseChecklistDoneBody,
  TAX_CHECKLIST_DEFAULTS,
} from "./taxChecklist";

test("TAX_CHECKLIST_DEFAULTS has three PL-oriented keys", () => {
  assert.equal(TAX_CHECKLIST_DEFAULTS.length, 3);
  assert.ok(TAX_CHECKLIST_DEFAULTS.some((d) => d.itemKey === "file_return"));
  assert.ok(!TAX_CHECKLIST_DEFAULTS.some((d) => d.itemKey === "review_belka"));
});

test("assertChecklistItemKey accepts defaults and rejects unknown", () => {
  assert.equal(assertChecklistItemKey("review_pit38"), "review_pit38");
  assert.throws(() => assertChecklistItemKey("nope"), /itemKey must be/);
});

test("parseChecklistDoneBody requires boolean", () => {
  assert.equal(parseChecklistDoneBody({ done: true }), true);
  assert.throws(() => parseChecklistDoneBody({ done: "yes" }), /done must/);
});
