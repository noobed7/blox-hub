import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { ready, makeTenant, closeDb, testDb } from "./setup";
import * as schema from "@/db/index";
import type { BlogComponent } from "@/render/types";
import { applyBinding, type DataContext } from "@/render/schema/binding";
import { resolveI18n } from "@/render/i18n";
import { entryLayout } from "@/lib/recipe-blog-layouts";

before(() => ready);
after(closeDb);

const c = (id: string, type: string, props: Record<string, unknown> = {}): BlogComponent =>
    ({ id, type, props, order: 0 }) as BlogComponent;

const oldEntry = () => [
    c("header", "header"),
    c("columns", "two-column-layout", {
        leftContent: [
            c("title", "page-header"),
            c("meta", "post-meta", { showAuthor: false, showDate: true, showCategory: true, author: "healthywithdeni" }),
            c("image", "image-block"),
            c("recipe", "recipe-details"),
            c("comments", "comments-section"),
        ],
        rightContent: [c("popular", "popular-recipes")],
    }),
];
const ids = (list: BlogComponent[]) => list.map((x) => x.id);
const left = (content: BlogComponent[]) =>
    (content.find((x) => x.id === "columns")!.props as { leftContent: BlogComponent[] }).leftContent;

test("post-meta shows the author setting (site title fallback) and every category, linked", () => {
    const meta = applyBinding(c("m", "post-meta", { binding: { mode: "field" }, authorPrefix: "" }) as never, {
        entry: { id: "1", slug: "s", title: "T", excerpt: null, data: {}, url: "/recipes/s", publishedOn: "2025-08-05T10:00:00Z",
            categories: [{ id: "a", slug: "a-b", name: "A" }, { id: "b", slug: "b", name: "B" }] },
        collection: { slug: "recipe", name: "R", namePlural: "Rs", basePath: "recipes", categoryBasePath: "category" },
        i18n: resolveI18n({ authorName: "", siteTitle: "My Site", language: "en" }),
    } as DataContext);
    assert.equal(meta.author, "My Site");
    assert.equal(meta.authorPrefix, "Written by");
    assert.deepEqual(meta.categories, [
        { name: "A", link: "/recipes/category/a-b" },
        { name: "B", link: "/recipes/category/b" },
    ]);
    assert.equal(resolveI18n({ authorName: " Deni ", siteTitle: "X" }).authorName, "Deni");
});

test("standard entry layout order: photo, categories, title, byline, recipe, share, like, comments", () => {
    const columns = left(entryLayout("S"));
    assert.deepEqual(ids(columns), ["image", "meta-categories", "title", "meta", "recipe", "share", "like", "comments"]);
});

test("upgrades stored templates once", async () => {
    const { migrateRecipeStandardPages, upgradeRecipeEntryPage } = await import("@/data-migrations/recipe-standard-pages");
    const { withTransaction } = await import("@/db");
    const T = await makeTenant("standard-pages@example.test");
    const page = async (slug: string, content: BlogComponent[]) => (await testDb.insert(schema.pagesTable)
        .values({ clientGuid: T, slug, title: slug, content: content as never, status: "draft", editedOn: new Date() }).returning())[0];
    const single = await page("recipe-single", oldEntry());
    const archive = await page("recipe-archive", [
        c("title", "page-header", { title: "Рецепти" }),
        c("grid", "recipe-grid", { binding: { mode: "query", query: { category: "current" } } }),
    ]);
    await testDb.insert(schema.collectionsTable).values({
        clientGuid: T, name: "Рецепта", namePlural: "Рецепти", slug: "recipe", basePath: "recipes",
        singleTemplatePageId: single.id, archiveTemplatePageId: archive.id, fields: [],
    });

    assert.equal(await withTransaction((tx) => migrateRecipeStandardPages(tx)), 2);
    const get = async (id: string) => (await testDb.select().from(schema.pagesTable).where(eq(schema.pagesTable.id, id)))[0].content as BlogComponent[];

    const next = left(await get(single.id));
    assert.deepEqual(ids(next), ["image", "meta-categories", "title", "meta", "recipe", "share", "comments"]);
    assert.equal((next[3].props as { showCategory: boolean }).showCategory, false);
    assert.equal((next[3].props as { author?: string }).author, undefined);
    assert.equal((next[1].props as { showCategory: boolean }).showCategory, true);

    const arch = await get(archive.id);
    assert.equal((arch[0].props as { fromCategory: boolean }).fromCategory, true);
    assert.equal((arch[1].props as { showByline: boolean }).showByline, true);

    assert.equal(await withTransaction((tx) => migrateRecipeStandardPages(tx)), 0);
    assert.equal(upgradeRecipeEntryPage(await get(single.id)), null);
});
