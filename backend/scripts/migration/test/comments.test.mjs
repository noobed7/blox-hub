import test from "node:test";
import assert from "node:assert/strict";
import { buildCommentPlan, importComments, mapPostsToEntries } from "../lib/commentsMigration.mjs";
import { htmlToPlainText } from "../lib/text.mjs";
import { createWpClient } from "../lib/wp.mjs";
import { HOSTS, TENANT, makeFakeStore, makeFetch } from "./helpers.mjs";

const posts = [
  { id: 10, slug: "%d0%ba%d0%b5%d0%ba%d1%81", title: { rendered: "Кекс" } },
  { id: 11, slug: "soup", title: { rendered: "Soup" } },
  { id: 12, slug: "ghost", title: { rendered: "Ghost" } },
];
const entries = [
  { id: "e-keks", slug: "keks", data: {} },
  { id: "e-soup", slug: "soup", data: {} },
];
const wpComments = [
  { id: 1, post: 10, parent: 0, author_name: "Мария &amp; Ко", date: "2020-05-01T13:00:00", date_gmt: "2020-05-01T10:00:00", content: { rendered: "<p>Страхотно!<br />Благодаря &#8211; <strong>много</strong></p>\n<p>Второ</p>" }, status: "approved" },
  { id: 2, post: 10, parent: 1, author_name: "Deni", date_gmt: "2020-05-01T11:00:00", content: { rendered: "<p>Радвам се</p>" }, status: "approved" },
  { id: 3, post: 10, parent: 2, author_name: "Мария", date_gmt: "2020-05-02T11:00:00", content: { rendered: "<p>Пак благодаря</p>" } },
  { id: 4, post: 11, parent: 0, author_name: "", date_gmt: "2020-06-01T00:00:00", content: { rendered: "<script>alert(1)</script><p>ok &lt;b&gt;</p>" } },
  { id: 5, post: 12, parent: 0, author_name: "X", date_gmt: "2020-06-01T00:00:00", content: { rendered: "<p>no entry</p>" } },
  { id: 6, post: 11, parent: 99, author_name: "Orphan", date_gmt: "2020-06-02T00:00:00", content: { rendered: "<p>orphan</p>" } },
  { id: 7, post: 11, parent: 0, author_name: "Spam", date_gmt: "2020-06-02T00:00:00", content: { rendered: "<p>spam</p>" }, status: "spam" },
  { id: 8, post: 11, parent: 0, author_name: "Empty", date_gmt: "2020-06-02T00:00:00", content: { rendered: "<p> </p>" } },
];
const wp = { posts: async () => posts, comments: async () => wpComments };

test("htmlToPlainText strips markup, keeps breaks, decodes entities", () => {
  assert.equal(htmlToPlainText("<p>a<br/>b</p><p>c &amp; d &lt;i&gt;</p><script>x()</script>"), "a\nb\n\nc & d <i>");
});

test("maps posts to entries via decoded cyrillic slug", () => {
  const { map, unmatched } = mapPostsToEntries(posts, entries);
  assert.equal(map.get(10).id, "e-keks");
  assert.deepEqual(unmatched.map((u) => u.postId), [12]);
});

test("plan: one-level threading, plain text, no email, skips", () => {
  const { map } = mapPostsToEntries(posts, entries);
  const { rows, skipped } = buildCommentPlan(wpComments, map);
  const by = Object.fromEntries(rows.map((r) => [r.wpId, r]));
  assert.equal(by[1].parentWpId, null);
  assert.equal(by[2].parentWpId, 1);
  assert.equal(by[3].parentWpId, 1, "reply-to-reply flattened to top-level ancestor");
  assert.equal(by[1].author, "Мария & Ко");
  assert.equal(by[1].content, "Страхотно!\nБлагодаря – много\n\nВторо");
  assert.equal(by[1].createdOn, "2020-05-01T10:00:00.000Z");
  assert.equal(by[4].author, "Anonymous");
  assert.equal(by[4].content, "ok <b>");
  assert.equal(by[6].parentWpId, null);
  assert.ok(by[6].note);
  assert.ok(!("email" in by[1]));
  assert.deepEqual(skipped.map((s) => s.wpId).sort(), [5, 7, 8]);
});

test("plan keeps an http(s) author_url as website, ignores others", () => {
  const { map } = mapPostsToEntries(posts, entries);
  const { rows } = buildCommentPlan(
    [
      { ...wpComments[0], author_url: "https://example.com/me" },
      { ...wpComments[3], author_url: "javascript:alert(1)" },
    ],
    map
  );
  assert.equal(rows[0].website, "https://example.com/me");
  assert.equal(rows[1].website, null);
});

test("apply inserts against the entry and collection template page; rerun adds nothing", async () => {
  const store = makeFakeStore({ entries });
  const args = { store, wp, tenant: TENANT, collectionSlug: "recipe" };
  const dry = await importComments({ ...args, apply: false });
  assert.equal(store.writes, 0);
  assert.equal(dry.inserted, 5);

  const r1 = await importComments({ ...args, apply: true });
  assert.equal(r1.inserted, 5);
  assert.equal(r1.replies, 2);
  assert.equal(store.comments.length, 5);
  assert.ok(store.comments.every((c) => c.pageId === "page-single" && c.entryId && c.tenant === TENANT));
  const root = store.comments.find((c) => c.content.startsWith("Страхотно"));
  const kids = store.comments.filter((c) => c.parentId);
  assert.equal(kids.length, 2);
  assert.ok(kids.every((k) => k.parentId === root.id));

  const w = store.writes;
  const r2 = await importComments({ ...args, apply: true });
  assert.equal(store.writes, w);
  assert.equal(r2.inserted, 0);
  assert.equal(r2.alreadyPresent, 5);
});

test("resume after partial import inserts only the missing comments and links replies", async () => {
  const store = makeFakeStorePartial();
  const r = await importComments({ store, wp, tenant: TENANT, collectionSlug: "recipe", apply: true });
  assert.equal(r.alreadyPresent, 1);
  assert.equal(r.inserted, 4);
  const reply = store.comments.find((c) => c.content === "Радвам се");
  assert.equal(reply.parentId, "pre1");
});

function makeFakeStorePartial() {
  return makeFakeStore({
    entries,
    comments: [
      { id: "pre1", entryId: "e-keks", author: "Мария & Ко", content: "Страхотно!\nБлагодаря – много\n\nВторо", createdOn: "2020-05-01T10:00:00.000Z", parentId: null },
    ],
  });
}

test("requires a single template page", async () => {
  const store = makeFakeStore({ entries, collection: { id: "c", singleTemplatePageId: null } });
  await assert.rejects(importComments({ store, wp, tenant: TENANT, collectionSlug: "recipe", apply: false }), /template/);
});

test("wp client paginates and is allowlist-bound", async () => {
  const mk = (n, start) => Array.from({ length: n }, (_, i) => ({ id: start + i }));
  const base = "https://healthywithdeni.com/wp-json/wp/v2";
  const hdr = { "content-type": "application/json", "x-wp-totalpages": "2" };
  const fetchImpl = async (url) => {
    const page = new URL(url).searchParams.get("page");
    return new Response(JSON.stringify(page === "1" ? mk(100, 0) : mk(5, 100)), { headers: hdr });
  };
  const all = await createWpClient({ base, hosts: HOSTS, fetchImpl }).comments();
  assert.equal(all.length, 105);
  await assert.rejects(
    createWpClient({ base: "https://evil.example/wp-json/wp/v2", hosts: HOSTS, fetchImpl, retryDelayMs: 1 }).posts(),
    /not allowlisted/
  );
  assert.ok(makeFetch);
});
