import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import setup from "../../src/test/setup.ts";
import { importRecipes } from "../import-wp-recipes.mjs";
import { fetchWpJson, retryWaitMs } from "../lib/wp-fetch.mjs";

const { client, closeDb, makeTenant, ready } = setup;
before(() => ready);
after(() => closeDb());

const post = (id, slug, title, category) => ({
  id, slug, title: { rendered: title }, excerpt: { rendered: "" }, content: { rendered: "<p>Text</p>" },
  date_gmt: "2026-01-01T00:00:00", categories: [category], tags: [], featured_media: 0,
});

const site = (posts, categories) => async (url) => {
  const data = url.includes("/categories") ? categories : url.includes("/posts") ? posts : [];
  return { data, headers: new Headers() };
};

test("new-only adds missing recipes and leaves existing recipes and categories alone", async () => {
  const tenant = await makeTenant("import@example.com");
  await client.query("insert into collections (client_guid, name, name_plural, slug, base_path) values ($1, 'Recipe', 'Recipes', 'recipe', '/recipes')", [tenant]);
  const soups = { id: 1, name: "Soups", slug: "soups", count: 1 };
  const cakes = { id: 2, name: "Cakes", slug: "cakes", count: 1 };
  await importRecipes({ client, tenant, wpBase: "https://blog.test/wp-json/wp/v2", fetchJson: site([post(1, "old", "Old", 1)], [soups, cakes]) });
  await client.query("update collection_entries set title = 'Edited by owner' where client_guid = $1", [tenant]);
  await client.query("update categories set name = 'Renamed' where client_guid = $1 and slug = 'soups'", [tenant]);
  await client.query("delete from categories where client_guid = $1 and slug = 'cakes'", [tenant]);

  const result = await importRecipes({
    client, tenant, wpBase: "https://blog.test/wp-json/wp/v2", newOnly: true,
    fetchJson: site([post(2, "fresh", "Fresh", 1), post(1, "old", "Old", 1)], [soups, cakes]),
  });

  assert.equal(result.entries, 1);
  const entries = await client.query("select slug, title from collection_entries where client_guid = $1 order by slug", [tenant]);
  assert.deepEqual(entries.rows, [{ slug: "fresh", title: "Fresh" }, { slug: "old", title: "Edited by owner" }]);
  const cats = await client.query("select name from categories where client_guid = $1", [tenant]);
  assert.deepEqual(cats.rows, [{ name: "Renamed" }]);
});

test("WordPress parent categories are kept, one level deep, including an empty parent", async () => {
  const tenant = await makeTenant("import-tree@example.com");
  await client.query("insert into collections (client_guid, name, name_plural, slug, base_path) values ($1, 'Recipe', 'Recipes', 'recipe', '/recipes')", [tenant]);
  const terms = [
    { id: 1, name: "Food", slug: "food", count: 0, parent: 0 },
    { id: 2, name: "Soups", slug: "soups", count: 0, parent: 1 },
    { id: 3, name: "Cold", slug: "cold", count: 1, parent: 2 },
  ];
  await importRecipes({ client, tenant, wpBase: "https://blog.test/wp-json/wp/v2", fetchJson: site([post(1, "a", "A", 3)], terms) });
  const { rows } = await client.query(
    "select c.slug, p.slug as parent from categories c left join categories p on p.id = c.parent_id where c.client_guid = $1 order by c.slug",
    [tenant]
  );
  assert.deepEqual(rows, [{ slug: "cold", parent: "food" }, { slug: "food", parent: null }]);
});

const reply = (status, body, headers = {}) => new Response(JSON.stringify(body), { status, headers });

test("a rate-limited request waits as told and tries again", async () => {
  const replies = [reply(429, {}, { "retry-after": "7" }), reply(200, [1])];
  const waits = [];
  const { data } = await fetchWpJson("https://x.test", { fetchImpl: async () => replies.shift(), sleep: async (ms) => waits.push(ms) });
  assert.deepEqual(data, [1]);
  assert.deepEqual(waits, [7000]);
});

test("a missing page is not retried, and repeated 429s give up", async () => {
  let calls = 0;
  const answer = (status) => ({ fetchImpl: async () => (calls++, reply(status, {})), sleep: async () => {}, tries: 3 });
  await assert.rejects(fetchWpJson("https://x.test", answer(404)), /404/);
  assert.equal(calls, 1);
  calls = 0;
  await assert.rejects(fetchWpJson("https://x.test", answer(429)), /429/);
  assert.equal(calls, 3);
  assert.equal(retryWaitMs(3, null), 20_000);
});
