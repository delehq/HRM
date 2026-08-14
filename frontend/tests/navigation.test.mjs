import { test } from "node:test";
import assert from "node:assert/strict";
import { collectionRows, modules } from "../src/schema.ts";

test("all fifteen navigation destinations provide filterable table rows", () => {
  const data = Object.fromEntries(
    Object.keys(modules).map((key) => [key, [{ id: key }]]),
  );
  data.settings = { companyName: "PeopleFlow", currency: "NGN" };
  const pages = ["dashboard", ...Object.keys(modules), "reports", "settings"];
  assert.equal(pages.length, 15);
  for (const page of pages) {
    const rows = collectionRows(data, page);
    assert.doesNotThrow(() => rows.filter((row) => row.id));
    assert.equal(rows.length, modules[page] ? 1 : 0, page);
  }
});

test("loading or missing bootstrap collections remain safe", () => {
  assert.deepEqual(collectionRows(null, "settings"), []);
  assert.deepEqual(collectionRows({}, "employees"), []);
});
