import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  PAGE_KINDS,
  buildPageComponents,
  siteFrame,
  buildRecipesIntro,
  planRecipesIntro,
  cleanWpHtml,
  decodeEntities,
  parseArgs,
  planImport,
  readWpMedia,
  readWpPage,
} from "../lib/wp-pages.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const fixture = JSON.parse(readFileSync(join(here, "fixtures", "wp-pages.json"), "utf8"));
const media = readWpMedia(fixture.media["11506"]);

test("parseArgs: dry run is the default and writes need --apply", () => {
  const args = parseArgs(["tenant-1"]);
  assert.equal(args.apply, false);
  assert.equal(args.publish, false);
  assert.equal(args.overwrite, false);
  assert.equal(args.clientGuid, "tenant-1");
  assert.equal(parseArgs(["t", "--apply", "--publish", "--overwrite"]).apply, true);
  assert.throws(() => parseArgs(["t", "--force"]), /Unknown option/);
});

test("cleanWpHtml removes Jetpack sharing, likes, embeds, scripts and empty paragraphs but keeps the text", () => {
  const html = cleanWpHtml(fixture.about.content.rendered);
  assert.match(html, /Радвам се да те видя тук/);
  assert.match(html, /Да победиш Хашимото/);
  assert.doesNotMatch(html, /sharedaddy|Share this|Like this|iframe|<script|<!--|&nbsp;<\/p>|<p>\s*<\/p>/);
});

test("cleanWpHtml drops embedded WP forms (our contact form replaces them) and keeps privacy notes", () => {
  const html = cleanWpHtml(fixture.contacts.content.rendered);
  assert.match(html, /Как съхранявам и обработвам личните Ви данни/);
  assert.doesNotMatch(html, /<form|jetpack-contact-form|name="name"|sharedaddy/);
});

test("readWpPage and readWpMedia pick the fields the builder needs", () => {
  const page = readWpPage(fixture.recipes);
  assert.equal(page.slug, "recipes");
  assert.equal(page.title, "Моята мисия");
  assert.match(page.html, /трудно е да промениш начинът си на живот &#8211; и да се откажеш/);
  assert.equal(media.src, fixture.media["11506"].source_url);
  assert.equal(readWpMedia(null), null);
});

test("decodeEntities handles named and numeric references", () => {
  assert.equal(decodeEntities("A &#8211; B &amp; C &hellip;"), "A – B & C …");
});

test("About: title, cover photo, then text, in the real blog's order", () => {
  const items = buildPageComponents({ kind: "about", page: readWpPage(fixture.about), media });
  assert.deepEqual(items.map((c) => c.type), ["page-header", "image-block", "text-block"]);
  assert.equal(items[0].props.title, "За мен");
  assert.equal(items[1].props.src, media.src);
  assert.deepEqual(items.map((c) => c.order), [0, 1, 2]);
  assert.ok(items.every((c) => c.id.startsWith("wp-about-")));
});

test("Contacts: privacy text then a contact form with name, email and message only", () => {
  const items = buildPageComponents({ kind: "contacts", page: readWpPage(fixture.contacts), media: null });
  assert.deepEqual(items.map((c) => c.type), ["page-header", "text-block", "contact-form"]);
  assert.equal(items[2].props.showSubject, false);
  assert.equal(items[2].props.buttonText, ""); // empty: the site language decides
  assert.match(items[1].props.content, /личните Ви данни/);
});

test("the mission page is no page of its own; its text is the recipe list intro", () => {
  assert.deepEqual(Object.keys(PAGE_KINDS), ["about", "contacts"]);
  const blocks = buildRecipesIntro({ page: readWpPage(fixture.recipes), media: null });
  assert.deepEqual(blocks.map((b) => b.type), ["text-block"]);
  assert.match(blocks[0].props.content, /^<h2>Моята мисия<\/h2>/);
  const withCover = buildRecipesIntro({ page: readWpPage(fixture.recipes), media });
  assert.deepEqual(withCover.map((b) => b.type), ["image-block", "text-block"]);
  assert.deepEqual(buildRecipesIntro({ page: { title: "T", html: "" }, media: null }), []);
});

const template = () => [
  { id: "ann", type: "announcement-bar", order: 0, props: {} },
  { id: "header", type: "header", order: 1, props: { title: "Mine" } },
  { id: "title", type: "page-header", order: 2, props: { title: "Рецепти" } },
  { id: "grid", type: "recipe-grid", order: 3, props: { columns: 2 } },
];

test("planRecipesIntro adds the intro after the header once and touches nothing else", () => {
  const blocks = buildRecipesIntro({ page: readWpPage(fixture.recipes), media: null });
  const first = planRecipesIntro({ content: template(), blocks, overwrite: false });
  assert.equal(first.action, "create");
  assert.deepEqual(first.content.map((c) => c.id), ["ann", "header", "wp-recipes-intro", "title", "grid"]);
  assert.deepEqual(first.content.map((c) => c.order), [0, 1, 2, 3, 4]);
  assert.deepEqual(first.content[4].props, { columns: 2 });

  const again = planRecipesIntro({ content: first.content, blocks, overwrite: false });
  assert.equal(again.action, "skip");
  assert.deepEqual(again.content, first.content);

  const edited = first.content.map((c) => (c.id === "wp-recipes-intro" ? { ...c, props: { ...c.props, content: "<p>x</p>" } } : c));
  assert.equal(planRecipesIntro({ content: edited, blocks, overwrite: false }).action, "skip");
  const over = planRecipesIntro({ content: edited, blocks, overwrite: true });
  assert.equal(over.action, "overwrite");
  assert.deepEqual(over.content.map((c) => c.id), ["ann", "header", "wp-recipes-intro", "title", "grid"]);
  assert.match(over.content[2].props.content, /Моята мисия/);
  assert.equal(planRecipesIntro({ content: template(), blocks: [], overwrite: false }).action, "none");
});

test("planImport creates missing pages, skips existing ones unless overwrite is set", () => {
  const pages = [{ slug: "about" }, { slug: "contacts" }];
  const existing = [{ id: "x1", slug: "about", status: "draft" }];
  const plan = planImport({ pages, existing, publish: false, overwrite: false });
  assert.equal(plan[0].action, "skip");
  assert.equal(plan[0].existingId, "x1");
  assert.equal(plan[1].action, "create");
  assert.equal(plan[1].status, "draft");

  const forced = planImport({ pages, existing, publish: false, overwrite: true });
  assert.equal(forced[0].action, "overwrite");
});

test("planImport treats a published row as different from a draft", () => {
  const pages = [{ slug: "about" }];
  const existing = [{ id: "d1", slug: "about", status: "draft" }];
  const plan = planImport({ pages, existing, publish: true, overwrite: false });
  assert.equal(plan[0].action, "create");
  assert.equal(plan[0].status, "published");
  assert.deepEqual(plan[0].warnings, []);
});

test("imported pages sit inside the site's own announcement bar, header and footer", () => {
  const frame = siteFrame([
    { id: "f", type: "footer", order: 9, props: {} },
    { id: "x", type: "hero", order: 2, props: {} },
    { id: "h", type: "header", order: 1, props: {} },
  ]);
  const items = buildPageComponents({ kind: "contacts", page: readWpPage(fixture.contacts), media: null, frame });
  assert.deepEqual(items.map((c) => c.type), ["header", "page-header", "text-block", "contact-form", "footer"]);
  assert.deepEqual(items.map((c) => c.order), [0, 1, 2, 3, 4]);
});

test("cleanWpHtml removes forms wrapped in single-quoted containers, with their messages", () => {
  const html = cleanWpHtml("<p>Keep</p><div data-x='1' class='jetpack-contact-form-container '><div class=\"sent\"><h4>Thank you</h4></div><form></form></div>");
  assert.equal(html, "<p>Keep</p>");
});
