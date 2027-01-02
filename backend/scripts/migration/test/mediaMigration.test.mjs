import test from "node:test";
import assert from "node:assert/strict";
import { migrateMedia } from "../lib/mediaMigration.mjs";
import { downloadImage } from "../lib/download.mjs";
import { HOSTS, JPEG, PNG, PUBLIC, TENANT, makeFakeStorage, makeFakeStore, makeFetch } from "./helpers.mjs";

const A = "https://healthywithdeni.com/wp-content/uploads/2020/01/a.jpg";
const B = "https://healthywithdeni.com/wp-content/uploads/2020/01/b.png";
const BAD = "https://healthywithdeni.com/wp-content/uploads/2020/01/missing.jpg";

const fixture = () =>
  makeFakeStore({
    entries: [
      { id: "e1", data: { picture: A, image: A, body: `<img src="${A}" srcset="${A} 1x, ${B} 2x"><img src="${BAD}">`, prepTime: "" } },
      { id: "e2", data: { picture: B, body: "no images" } },
    ],
    categories: [
      { id: "c1", image: A },
      { id: "c2", image: null },
      { id: "c3", image: "https://cdn.other.test/x.jpg" },
    ],
    pages: [
      { id: "p1", content: [{ id: "h", type: "hero", order: 0, props: { backgroundImage: B } }] },
      { id: "p2", content: null },
    ],
  });

const setup = () => {
  const fetchImpl = makeFetch({
    [A]: { body: JPEG, headers: { "content-type": "image/jpeg" } },
    [B]: { body: PNG, headers: { "content-type": "image/png" } },
  });
  const download = (url) => downloadImage(url, { fetchImpl, allowedHosts: HOSTS });
  return { fetchImpl, download, storage: makeFakeStorage(), store: fixture() };
};
const run = (ctx, apply) =>
  migrateMedia({ ...ctx, tenant: TENANT, collectionSlug: "recipe", apply, publicDomain: PUBLIC, hosts: HOSTS });

test("dry-run reports but writes nothing and downloads nothing", async () => {
  const ctx = setup();
  const r = await run(ctx, false);
  assert.equal(ctx.store.writes, 0);
  assert.equal(ctx.storage.puts, 0);
  assert.equal(ctx.fetchImpl.calls.length, 0);
  assert.equal(r.uniqueUrls, 3);
  assert.equal(r.wouldUpload, 3);
  assert.deepEqual(r.rows, { entries: 2, categories: 1, pages: 1, sharedBlocks: 0, settings: 0 });
  assert.match(ctx.store.entries[0].data.picture, /healthywithdeni/);
});

test("apply uploads, registers media, rewrites everything; failed url is kept and reported", async () => {
  const ctx = setup();
  const r = await run(ctx, true);
  assert.equal(r.uploaded, 2);
  assert.equal(r.failed.length, 1);
  assert.equal(r.failed[0].url, BAD);
  assert.equal(ctx.storage.objects.size, 2);
  assert.equal(ctx.store.media.size, 2);
  for (const [key, m] of ctx.store.media) {
    assert.match(key, new RegExp(`^uploads/${TENANT}/wp-`));
    assert.equal(m.url, `${PUBLIC}/${key}`);
    assert.ok(m.size > 0 && m.mimeType.startsWith("image/"));
  }
  const d = ctx.store.entries[0].data;
  assert.match(d.picture, /^https:\/\/cdn\.example\.test\/uploads\//);
  assert.equal(d.picture, d.image);
  assert.match(d.body, new RegExp(`srcset="${d.picture} 1x, ${PUBLIC}/uploads/\\S+ 2x"`));
  assert.ok(d.body.includes(BAD), "unmigrated url is left intact");
  assert.equal(d.prepTime, "");
  assert.match(ctx.store.categories[0].image, /^https:\/\/cdn\.example\.test/);
  assert.equal(ctx.store.categories[2].image, "https://cdn.other.test/x.jpg");
  assert.match(ctx.store.pages[0].content[0].props.backgroundImage, /^https:\/\/cdn\.example\.test/);
});

test("second apply is a no-op for finished work (idempotent) and retries only failures", async () => {
  const ctx = setup();
  await run(ctx, true);
  const writes = ctx.store.writes;
  const puts = ctx.storage.puts;
  const fetches = ctx.fetchImpl.calls.length;
  const r = await run(ctx, true);
  assert.equal(ctx.store.writes, writes);
  assert.equal(ctx.storage.puts, puts);
  assert.equal(r.uploaded, 0);
  assert.equal(r.failed.length, 1);
  assert.equal(ctx.fetchImpl.calls.length, fetches + 1, "only the failed url is retried");
});

test("resume: object already in storage but not registered is adopted without re-download", async () => {
  const ctx = setup();
  await run(ctx, true);
  // Simulate a crash after upload, before media registration + row updates.
  ctx.store.media.clear();
  const fresh = fixture();
  ctx.store.entries = fresh.entries;
  ctx.store.categories = fresh.categories;
  ctx.store.pages = fresh.pages;
  const fetches = ctx.fetchImpl.calls.length;
  const puts = ctx.storage.puts;
  const r = await run(ctx, true);
  assert.equal(r.adoptedFromStorage, 2);
  assert.equal(ctx.storage.puts, puts);
  assert.equal(ctx.fetchImpl.calls.length, fetches + 1, "only the failing url hits the network");
  assert.equal(ctx.store.media.size, 2);
  assert.match(ctx.store.entries[1].data.picture, /^https:\/\/cdn\.example\.test/);
});

test("concurrent edit: optimistic update skips changed rows instead of clobbering", async () => {
  const ctx = setup();
  const orig = ctx.store.listEntries;
  ctx.store.listEntries = async () => {
    const rows = await orig();
    ctx.store.entries[1].data = { picture: "edited-by-admin" };
    return rows;
  };
  const r = await run(ctx, true);
  assert.equal(r.rowsSkippedConflict, 1);
  assert.equal(ctx.store.entries[1].data.picture, "edited-by-admin");
});

test("apply requires a public domain; unknown collection errors", async () => {
  const ctx = setup();
  await assert.rejects(migrateMedia({ ...ctx, tenant: TENANT, collectionSlug: "recipe", apply: true, hosts: HOSTS }), /R2_PUBLIC_DOMAIN/);
  ctx.store.findCollection = async () => null;
  await assert.rejects(run(ctx, false), /not found/);
});

test("image urls inside data.recipe (steps, photos, nested) are migrated too", async () => {
  const ctx = setup();
  ctx.store.entries.push({
    id: "e3",
    data: {
      recipe: {
        intro: `see ${A}`,
        stepGroups: [{ title: "", steps: [{ text: "mix", image: A }, { text: "bake", image: B }] }],
        photos: [B],
        videoUrl: "https://youtu.be/x",
      },
    },
  });
  const r = await run(ctx, true);
  const rec = ctx.store.entries[2].data.recipe;
  assert.equal(r.failed.length, 1); // only the pre-existing missing.jpg fixture
  assert.match(rec.stepGroups[0].steps[0].image, /^https:\/\/cdn\.example\.test\/uploads\//);
  assert.match(rec.stepGroups[0].steps[1].image, /^https:\/\/cdn\.example\.test\/uploads\//);
  assert.match(rec.photos[0], /^https:\/\/cdn\.example\.test\/uploads\//);
  assert.equal(rec.photos[0], rec.stepGroups[0].steps[1].image);
  assert.ok(rec.intro.startsWith("see https://cdn.example.test/"));
  assert.equal(rec.videoUrl, "https://youtu.be/x");
});

test("unpublished builder changes are rewritten too", async () => {
  const url = `https://${HOSTS[0]}/wp-content/uploads/pending.jpg`;
  const store = makeFakeStore({
    sharedBlocks: [{ id: "s1", props: {}, draftProps: { src: url } }],
    settings: [{ id: "set", design: null, designDraft: null }],
  });
  await migrateMedia({
    store, storage: makeFakeStorage(), download: async () => ({ body: JPEG, contentType: "image/jpeg" }),
    tenant: TENANT, apply: true, publicDomain: PUBLIC, hosts: HOSTS,
  });
  assert.ok(store.sharedBlocks[0].draftProps.src.startsWith(PUBLIC));
});
