import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { ready, makeTenant, closeDb, testDb } from "./setup";
import * as schema from "@/db/index";
import type { Component } from "@/types/page";

before(() => ready);
after(closeDb);

const c = (type: string, props: Record<string, unknown> = {}, id = type) => ({ id, type, props, order: 0 });
const spread = (s: string) => Object.fromEntries([...s].map((ch, i) => [String(i), ch]));

test("variants move out of style, corrupted values are rebuilt, everywhere blocks are stored", async () => {
    const { migrateStoredBlocks } = await import("@/data-migrations/stored-blocks");
    const { withTransaction } = await import("@/db");
    const T = await makeTenant("variants@example.test");
    const content = [
        c("divider", { style: "dashed" }),
        c("two-column-layout", {
            leftContent: [c("category-tags", { textSize: "sm", style: { ...spread("underline"), backgroundColor: "#000000" } })],
            rightContent: [c("pagination", { style: spread("prev-next") })],
        }),
        c("search-bar", { style: { paddingX: 4 } }),
        c("navigation", { style: "vertical", variant: "horizontal" }),
        c("header", { style: { hidden: true } }),
    ];
    const pages = await testDb.insert(schema.pagesTable).values(
        (["draft", "published"] as const).map((status) => ({
            clientGuid: T, slug: "p", title: "P", status, content: content as unknown as Component[],
        }))
    ).returning();
    const [shared] = await testDb.insert(schema.sharedBlocksTable)
        .values({ clientGuid: T, name: "S", type: "search-bar", props: { style: "rounded" } }).returning();

    assert.deepEqual(await withTransaction((tx) => migrateStoredBlocks(tx)), { pages: 2, sharedBlocks: 1 });
    for (const page of pages) {
        const [row] = await testDb.select().from(schema.pagesTable).where(eq(schema.pagesTable.id, page.id));
        const got = row.content as unknown as ReturnType<typeof c>[];
        assert.deepEqual(got[0].props, { variant: "dashed" });
        const columns = got[1].props as { leftContent: ReturnType<typeof c>[]; rightContent: ReturnType<typeof c>[] };
        assert.deepEqual(columns.leftContent[0].props, { variant: "underline", styles: { root: { base: { background: "#000000" } } } });
        assert.deepEqual(columns.rightContent[0].props, { variant: "prev-next" });
        assert.deepEqual(got[2].props, { styles: { root: { base: { paddingX: 4 } } } });
        assert.deepEqual(got[3].props, { variant: "horizontal" });
        assert.deepEqual(got[4].props, { hidden: true });
    }
    const [after] = await testDb.select().from(schema.sharedBlocksTable).where(eq(schema.sharedBlocksTable.id, shared.id));
    assert.deepEqual(after.props, { styles: { input: { base: { radius: 999 } } } });
    assert.deepEqual(await withTransaction((tx) => migrateStoredBlocks(tx)), { pages: 0, sharedBlocks: 0 });
});

test("old default texts are removed only on an exact match", async () => {
    const { transformContent } = await import("@/data-migrations/stored-blocks");
    const out = transformContent([
        c("newsletter", { title: "Sign up for email updates", subtitle: "My own words", buttonText: "Sign Up" }),
        c("post-meta", { author: "Author name", date: "January 6, 2025", category: "Category", showDate: true }),
        c("recipe-details", { ingredientsTitle: "Необходими продукти", stepsTitle: "Steps" }),
        c("comments-section", { title: "Comments " }),
    ]) as ReturnType<typeof c>[];
    assert.deepEqual(out.map((x) => x.props), [
        { subtitle: "My own words" },
        { showDate: true },
        { stepsTitle: "Steps" },
        { title: "Comments " },
    ]);
    assert.equal(transformContent(out), null);
});

test("removed settings move to the closest remaining one", async () => {
    const { transformContent } = await import("@/data-migrations/stored-blocks");
    const out = transformContent([
        c("recipe-list", { layout: "grid", imagePosition: "left" }),
        c("recipe-list", { layout: "list", showImage: false }),
        c("pagination", { style: "load-more" }),
        c("comments-section", { showAvatar: false, allowReplies: false }),
    ]) as ReturnType<typeof c>[];
    assert.deepEqual(out.map((x) => x.props), [
        { imagePosition: "top" },
        { showImage: false },
        { variant: "prev-next" },
        { allowReplies: false },
    ]);
    assert.equal(transformContent(out), null);
});

test("blog posts and recipe card blocks become lists and grids without losing content", async () => {
    const { transformContent } = await import("@/data-migrations/stored-blocks");
    const post = { title: "A", excerpt: "e", image: "i", category: "c", date: "d" };
    const out = transformContent([
        c("blog-list", { layout: "list", showDate: true, posts: [post], style: { paddingX: 4 } }),
        c("two-column-layout", {
            leftContent: [c("blog-list", { layout: "grid", showImage: false, fullExcerpt: true, binding: { mode: "query", query: { limit: 3 } } })],
            rightContent: [c("recipe-card", { recipe: { title: "Soup", cookTime: "1 h" }, showMeta: false })],
        }),
        c("recipe-card", { recipe: {}, binding: { mode: "field", fields: { "recipe.title": "title" } } }),
    ]) as ReturnType<typeof c>[];

    assert.equal(out[0].type, "recipe-list");
    assert.deepEqual(out[0].props, { showDate: true, styles: { root: { base: { paddingX: 4 } } }, showImage: true, recipes: [post], imagePosition: "left" });
    const columns = out[1].props as { leftContent: ReturnType<typeof c>[]; rightContent: ReturnType<typeof c>[] };
    assert.equal(columns.leftContent[0].type, "recipe-grid");
    assert.deepEqual(columns.leftContent[0].props, {
        showImage: false, fullExcerpt: true, binding: { mode: "query", query: { limit: 3 } }, showDate: true, styles: { root: { base: { perRow: 2 } } },
    });
    const card = columns.rightContent[0].props as { recipes: Record<string, string>[]; binding: unknown; styles: unknown; showMeta: boolean };
    assert.equal(columns.rightContent[0].type, "recipe-grid");
    assert.deepEqual(card.styles, { root: { base: { perRow: 1, itemWidth: 352 } } });
    assert.equal(card.showMeta, false);
    assert.equal(card.recipes.length, 1);
    assert.equal(card.recipes[0].title, "Soup");
    assert.equal(card.recipes[0].cookTime, "1 h");
    assert.deepEqual(card.binding, { mode: "static" });
    assert.deepEqual((out[2].props as { binding: unknown }).binding, { mode: "field", fields: { title: "title" } });
    assert.equal(transformContent(out), null);
});

test("a grid linked to the current post shows it as its single item", async () => {
    const { applyBinding } = await import("@/render/schema/binding");
    const props = applyBinding(
        { id: "g", type: "recipe-grid", props: { recipes: [{ title: "typed" }, { title: "x" }], binding: { mode: "field", fields: { title: "title" } } } },
        { entry: { id: "1", slug: "s", title: "From entry", excerpt: null, data: {}, categories: [], publishedOn: null, url: "/s" } }
    );
    assert.deepEqual(props.recipes, [{ title: "From entry" }]);
});
