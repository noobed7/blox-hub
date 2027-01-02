import test from "node:test";
import assert from "node:assert/strict";
import { addTags, mergeTags } from "../lib/tagsMigration.mjs";
import { TENANT, makeFakeStore } from "./helpers.mjs";

const posts = [
  { id: 1, slug: "keks", title: { rendered: "Кекс" }, tags: [5, 6] },
  { id: 2, slug: "soup", title: { rendered: "Soup" }, tags: [5] },
  { id: 3, slug: "old", title: { rendered: "Old" }, tags: [6] },
  { id: 4, slug: "ghost", title: { rendered: "Ghost" }, tags: [5] },
];
const wp = {
  postTags: async () => posts,
  tags: async () => [{ id: 5, name: "lowcarb" }, { id: 6, name: "Low &amp; Slow" }],
};
const entries = () => [
  { id: "e1", slug: "keks", data: { image: "x", recipe: { steps: [], tags: ["Mine"] } } },
  { id: "e2", slug: "soup", data: { recipe: { tags: ["LOWCARB"] } } },
  { id: "e3", slug: "old", data: { body: "text" } },
];

test("mergeTags keeps existing and ignores case-insensitive duplicates", () => {
  assert.deepEqual(mergeTags(["A"], ["a", "b", "B"]), ["A", "b"]);
});

test("dry run writes nothing; apply only adds tags; rerun changes nothing", async () => {
  const store = makeFakeStore({ entries: entries() });
  const args = { store, wp, tenant: TENANT, collectionSlug: "recipe" };
  const dry = await addTags({ ...args, apply: false });
  assert.equal(store.writes, 0);
  assert.equal(dry.updated, 2);
  assert.equal(dry.unmatchedPosts.length, 1);

  const done = await addTags({ ...args, apply: true });
  assert.equal(done.updated, 2);
  const by = Object.fromEntries(store.entries.map((e) => [e.id, e.data]));
  assert.deepEqual(by.e1.recipe.tags, ["Mine", "lowcarb", "Low & Slow"]);
  assert.equal(by.e1.image, "x", "other fields untouched");
  assert.deepEqual(by.e2.recipe.tags, ["LOWCARB"], "already has it (case-insensitive)");
  assert.deepEqual(by.e3, { body: "text", tags: ["Low & Slow"] }, "old format keeps flat tags for the converter");

  const writes = store.writes;
  const again = await addTags({ ...args, apply: true });
  assert.equal(again.updated, 0);
  assert.equal(store.writes, writes);
});
