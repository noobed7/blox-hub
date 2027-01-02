// Every place a tenant can store image URLs, through the real SQL on an in-memory Postgres.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import * as setup from "../../../src/test/setup.ts";
import { migrateMedia } from "../lib/mediaMigration.mjs";
import { createPgStore } from "../lib/pgStore.mjs";
import { HOSTS, JPEG, PUBLIC, makeFakeStorage } from "./helpers.mjs";

// setup.ts is compiled as CommonJS, so its exports may arrive under `default`.
const db = setup.default ?? setup;

const url = (name) => `https://healthywithdeni.com/wp-content/uploads/2020/01/${name}.jpg`;
const sql = async (text, params) => (await db.client.query(text, params)).rows;
const store = createPgStore({
  query: async (text, params) => {
    const r = await db.client.query(text, params);
    return { rows: r.rows, rowCount: r.affectedRows };
  },
});

const columns = {
  entries: "select data as v from collection_entries where client_guid = $1 order by slug",
  categories: "select array[image, description] as v from categories where client_guid = $1",
  pages: "select content as v from pages where client_guid = $1",
  shared: "select props as v from shared_blocks where client_guid = $1",
  settings: "select jsonb_build_array(site_icon, theme_overrides) as v from settings where client_guid = $1",
};
const snapshot = async (tenant) => {
  const out = {};
  for (const [name, query] of Object.entries(columns)) out[name] = (await sql(query, [tenant])).map((r) => r.v);
  return out;
};

const seed = async (tenant) => {
  const j = JSON.stringify;
  for (const slug of ["recipe", "story"]) {
    const [c] = await sql(
      `insert into collections (client_guid, name, name_plural, slug, base_path) values ($1, $2, $2, $2, $2) returning id`,
      [tenant, slug]
    );
    await sql(
      `insert into collection_entries (client_guid, collection_id, slug, title, data) values ($1, $2, $3, $3, $4::jsonb)`,
      [
        tenant,
        c.id,
        slug,
        j({
          body: `<img src="${url(slug)}?w=1&#038;h=2" srcset="${url("s300")} 300w,\n ${url("s600")} 600w"><a href=&quot;${url("q")}&quot;>x</a>`,
        }),
      ]
    );
  }
  await sql(`insert into categories (client_guid, name, slug, image, description) values ($1, 'C', 'c', $2, $3)`, [
    tenant,
    url("cat"),
    `<img src="${url("catdesc")}">`,
  ]);
  const block = (type, props) => ({ id: type, type, order: 0, props });
  await sql(`insert into pages (client_guid, slug, title, content) values ($1, 'home', 'Home', $2::jsonb)`, [
    tenant,
    j([
      block("two-column-layout", {
        leftContent: [block("image-block", { src: url("left") })],
        rightContent: [block("image-gallery", { images: [{ src: url("right") }] })],
      }),
    ]),
  ]);
  await sql(`insert into shared_blocks (client_guid, name, type, props) values ($1, 'Side', 'two-column-layout', $2::jsonb)`, [
    tenant,
    j({ leftContent: [block("text-block", { content: `<img src="${url("shared")}">` })], rightContent: [] }),
  ]);
  await sql(`insert into settings (client_guid, site_icon, theme_overrides) values ($1, $2, $3::jsonb)`, [
    tenant,
    url("icon"),
    j({ note: url("design") }),
  ]);
};

let mine;
let other;
before(async () => {
  await db.ready;
  mine = await db.makeTenant("a@example.test");
  other = await db.makeTenant("b@example.test");
  await seed(mine);
  await seed(other);
});
after(() => db.closeDb());

const run = (storage, apply) =>
  migrateMedia({
    store,
    storage,
    download: async () => ({ body: JPEG, contentType: "image/jpeg" }),
    tenant: mine,
    apply,
    publicDomain: PUBLIC,
    hosts: HOSTS,
  });

const ROWS = { entries: 2, categories: 1, pages: 1, sharedBlocks: 1, settings: 1 };

test("dry run finds every place and writes nothing", async () => {
  const start = await snapshot(mine);
  const r = await run(null, false);
  assert.deepEqual(r.rows, ROWS);
  assert.equal(r.uniqueUrls, 12);
  assert.deepEqual(await snapshot(mine), start);
});

test("apply rewrites every place for this tenant only, and a rerun does nothing", async () => {
  const untouched = await snapshot(other);
  const storage = makeFakeStorage();
  const r = await run(storage, true);
  assert.deepEqual(r.rows, ROWS);
  assert.deepEqual(r.failed, []);
  assert.equal(r.rowsSkippedConflict, 0);
  assert.equal(r.uploaded, 12);
  const done = await snapshot(mine);
  assert.ok(!JSON.stringify(done).includes("healthywithdeni.com"));
  assert.match(done.entries[0].body, /src="https:\/\/cdn\.example\.test\/uploads\/\S+\.jpg" srcset="\S+ 300w,\n \S+ 600w"/);
  assert.match(done.entries[0].body, /href=&quot;https:\/\/cdn\.example\.test\/\S+\.jpg&quot;/);
  assert.deepEqual(await snapshot(other), untouched);

  const again = await run(storage, true);
  assert.equal(again.uniqueUrls, 0);
  assert.deepEqual(again.rows, { entries: 0, categories: 0, pages: 0, sharedBlocks: 0, settings: 0 });
  assert.deepEqual(await snapshot(mine), done);
});
