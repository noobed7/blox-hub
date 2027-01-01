import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { ready, makeTenant, closeDb, testDb } from "./setup";
import * as schema from "@/db/index";
import type { BlogComponent } from "@/render/types";

before(() => ready);
after(closeDb);

const c = (id: string, type: string, props: Record<string, unknown> = {}): BlogComponent =>
    ({ id, type, props, order: 0 }) as BlogComponent;
const p = (x: BlogComponent) => x.props as Record<string, unknown>;

const oldHome = () => [
    c("header", "header"),
    c("tiles", "category-cards", { columns: 3, categories: [{ name: "Keep me" }] }),
    c("popular", "popular-recipes", { title: "Mine" }),
    c("about", "author-bio", { name: "ABOUT ME", bio: "Owner text", imageShape: "circle" }),
    c("list", "recipe-list", { showDate: true, imagePosition: "left", recipes: [], title: "kept" }),
    c("pages", "pagination", { style: "numbers" }),
    c("columns", "two-column-layout", {
        leftWidth: 70, reverseOnMobile: true,
        leftContent: [c("list2", "recipe-list", { showDate: true })],
        rightContent: [c("popular2", "popular-recipes"), c("about2", "author-bio")],
    }),
    c("news", "newsletter"),
];
const ids = (l: BlogComponent[]) => l.map((x) => x.id);

test("home page: only the named properties change, sidebar blocks go after the posts", async () => {
    const { upgradeHomePage } = await import("@/data-migrations/real-blog-parity");
    const next = upgradeHomePage(oldHome())!;
    assert.deepEqual(ids(next), ["header", "tiles", "list", "pages", "popular", "about", "columns", "news"]);
    assert.deepEqual(next.map((x) => x.order), [0, 1, 2, 3, 4, 5, 6, 7]);
    const by = Object.fromEntries(next.map((x) => [x.id, x]));
    assert.equal(p(by.tiles).columns, 1);
    assert.deepEqual(p(by.tiles).categories, [{ name: "Keep me" }]);
    assert.equal(p(by.pages).maxVisiblePages, 3);
    assert.equal(p(by.pages).style, "numbers");
    assert.equal(p(by.list).imagePosition, "top");
    assert.equal(p(by.list).showDate, false);
    assert.equal(p(by.list).title, "kept");
    assert.equal(p(by.about).imageShape, "square");
    assert.equal(p(by.about).bio, "Owner text");
    assert.equal(p(by.popular).title, "Mine");
    // Posts in the left column, sidebar on the right: on a phone the left comes first.
    assert.equal(p(by.columns).reverseOnMobile, false);
    const inner = p(by.columns).leftContent as BlogComponent[];
    assert.equal(p(inner[0]).imagePosition, "top");
    assert.equal(upgradeHomePage(next), null);
});

test("contact forms lose the subject field, nothing else", async () => {
    const { upgradeContactForms } = await import("@/data-migrations/real-blog-parity");
    const next = upgradeContactForms([c("t", "page-header"), c("f", "contact-form", { title: "Hi", showSubject: true })])!;
    assert.equal(p(next[1]).showSubject, false);
    assert.equal(p(next[1]).title, "Hi");
    assert.equal(upgradeContactForms(next), null);
    assert.equal(upgradeContactForms("nope"), null);
});

test("migration: theme, pages and settings, only for recipe tenants, twice is the same", async () => {
    const { migrateRealBlogParity } = await import("@/data-migrations/real-blog-parity");
    const { withTransaction } = await import("@/db");
    const T = await makeTenant("parity@example.test");
    const O = await makeTenant("parity-other@example.test");
    const page = async (guid: string, slug: string, content: BlogComponent[], theme: string | null = null) =>
        (await testDb.insert(schema.pagesTable).values({ clientGuid: guid, slug, title: slug, content: content as never, theme, status: "published" }).returning())[0];
    const home = await page(T, "home", oldHome());
    const single = await page(T, "recipe-single", [c("r", "recipe-details")], "forest");
    const archive = await page(T, "recipe-archive", [c("g", "recipe-grid")]);
    const contacts = await page(T, "contacts", [c("f", "contact-form", { showSubject: true })]);
    const other = await page(T, "some-post", [c("t", "text-block")]);
    const foreignHome = await page(O, "home", oldHome());
    await testDb.insert(schema.collectionsTable).values({
        clientGuid: T, name: "Рецепта", namePlural: "Рецепти", slug: "recipe", basePath: "recipes",
        singleTemplatePageId: single.id, archiveTemplatePageId: archive.id, fields: [],
    });
    await testDb.insert(schema.settingsTable).values({ clientGuid: T });
    await testDb.insert(schema.settingsTable).values({ clientGuid: O });

    const first = await withTransaction((tx) => migrateRealBlogParity(tx));
    assert.deepEqual(first, { pages: 4, settings: 1 });
    const row = async (id: string) => (await testDb.select().from(schema.pagesTable).where(eq(schema.pagesTable.id, id)))[0];
    for (const x of [home, single, archive, contacts]) assert.equal((await row(x.id)).theme, "heritage");
    assert.equal((await row(other.id)).theme, null);
    assert.equal((await row(foreignHome.id)).theme, null);
    assert.deepEqual((await row(foreignHome.id)).content, oldHome());
    assert.equal(p(((await row(contacts.id)).content as unknown as BlogComponent[])[0]).showSubject, false);

    const s = async (g: string) => (await testDb.select().from(schema.settingsTable).where(eq(schema.settingsTable.clientGuid, g)))[0];
    assert.equal((await s(T)).siteTitle, "Healthy with Deni");
    assert.equal((await s(T)).authorName, "healthywithdeni");
    assert.equal((await s(O)).siteTitle, "My Blog");

    assert.deepEqual(await withTransaction((tx) => migrateRealBlogParity(tx)), { pages: 0, settings: 0 });

    await testDb.update(schema.settingsTable).set({ siteTitle: "Custom", authorName: "Deni" }).where(eq(schema.settingsTable.clientGuid, T));
    await withTransaction((tx) => migrateRealBlogParity(tx));
    assert.equal((await s(T)).siteTitle, "Custom");
    assert.equal((await s(T)).authorName, "Deni");
});

test("only the old stock colours are replaced on the home page", async () => {
    const { upgradeHomePage } = await import("@/data-migrations/real-blog-parity");
    const block = (id: string, type: string, backgroundColor: string) => ({ id, type, order: 0, props: { backgroundColor, showSubject: false, imageShape: "square" } });
    const out = upgradeHomePage([block("n", "newsletter", "#1a1a1a"), block("a", "author-bio", "#fff5f5")])!;
    assert.deepEqual(out.map((c) => (c.props as { backgroundColor: string }).backgroundColor), ["", "#ffffff"]);
    assert.equal(upgradeHomePage([block("n", "newsletter", "#123456")]), null);
});
