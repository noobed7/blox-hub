import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { ready, makeTenant, closeDb, testDb } from "./setup";
import * as schema from "@/db/index";
import { blockParts, stylesError } from "@/render/style";
import type { Component } from "@/types/page";

before(() => ready);
after(closeDb);

const c = (type: string, props: Record<string, unknown> = {}) => ({ id: type, type, props, order: 0 });

const migrate = async (type: string, props: Record<string, unknown>) => {
    const { transformContent } = await import("@/data-migrations/stored-blocks");
    const out = transformContent([c(type, props)]) as ReturnType<typeof c>[] | null;
    if (!out) return null;
    assert.equal(stylesError(blockParts(out[0].type), out[0].props.styles), null, type);
    assert.equal(transformContent(out), null, `${type} twice`);
    return out[0].props;
};

test("old default values are dropped so that they do not override the blog design", async () => {
    assert.deepEqual(await migrate("header", { title: "T", titleSize: "xl", titleFont: "heading", titleColor: "#111111", titleStyle: "normal", titleWeight: "bold", backgroundColor: "#ffffff" }), { title: "T" });
    assert.deepEqual(await migrate("author-bio", { backgroundColor: "#f5f5f5", nameColor: "#000000", bioColor: "#666666", nameSize: "lg", bioSize: "sm", padding: "md" }), {});
    assert.deepEqual(await migrate("announcement-bar", { backgroundColor: "#111111", textColor: "#ffffff" }), {});
    assert.deepEqual(await migrate("category-tags", { textSize: "base", font: "heading" }), {});
});

test("chosen values move to the named parts", async () => {
    assert.deepEqual(await migrate("header", { titleSize: "2xl", titleColor: "#AABBCC", titleStyle: "italic" }), {
        styles: { title: { base: { fontSize: 24, color: "#aabbcc", fontStyle: "italic" } } },
    });
    assert.deepEqual(await migrate("recipe-grid", { titleSize: "xl" }), {
        styles: { title: { base: { fontSize: 30 }, wide: { fontSize: 36 } } },
    });
    assert.deepEqual(await migrate("announcement-bar", { backgroundColor: "#000000", textColor: "#ffffff" }), {
        styles: { root: { base: { background: "#000000" } }, text: { base: { color: "#ffffff" } }, link: { base: { color: "#ffffff" } } },
    });
    assert.deepEqual(await migrate("hero", { style: { fontSize: "3xl", textColor: "#123456", paddingY: 40, hidden: true } }), {
        hidden: true,
        styles: {
            title: { base: { color: "#123456" } },
            text: { base: { color: "#123456", fontSize: 30 } },
            input: { base: { color: "#123456" } },
            button: { base: { color: "#123456" } },
            root: { base: { paddingY: 40 } },
        },
    });
});

test("unsafe stored values are left behind", async () => {
    assert.deepEqual(await migrate("header", { titleColor: "red;}" }), {});
    assert.deepEqual(await migrate("divider", { color: "url(x)" }), {});
});

test("built-in layouts need no migration", async () => {
    const { transformContent } = await import("@/data-migrations/stored-blocks");
    const layouts = await import("@/lib/recipe-blog-layouts");
    const words = { heading: "h", formTitle: "t", formSubtitle: "s", formButton: "b" };
    assert.equal(transformContent(layouts.contactsLayout("Blog", words)), null);
});

test("the home page's theme becomes the blog's preset and page themes are cleared", async () => {
    const { migrateBlogDesign } = await import("@/data-migrations/block-styles");
    const { withTransaction } = await import("@/db");
    const A = await makeTenant("design-a@example.test");
    const B = await makeTenant("design-b@example.test");
    const page = (clientGuid: string, slug: string, theme: string | null, status: "draft" | "published" = "published") => ({
        clientGuid, slug, title: slug, status, theme, content: [] as Component[],
    });
    await testDb.insert(schema.pagesTable).values([
        page(A, "home", "ocean", "draft"), page(A, "home", "forest"), page(A, "about", "midnight"), page(B, "about", "sunset"),
    ]);
    await testDb.insert(schema.settingsTable).values({ clientGuid: B, design: { preset: "lavender", colors: { accent: "1 2% 3%" } } });

    assert.equal(await withTransaction((tx) => migrateBlogDesign(tx)), 2);
    const settingsOf = async (guid: string) =>
        (await testDb.select().from(schema.settingsTable).where(eq(schema.settingsTable.clientGuid, guid)))[0];
    assert.deepEqual((await settingsOf(A)).design, { preset: "forest" });
    assert.deepEqual((await settingsOf(B)).design, { preset: "lavender", colors: { accent: "1 2% 3%" } });
    const pages = await testDb.select().from(schema.pagesTable);
    assert.ok(pages.every((p) => p.theme === null));
    assert.equal(await withTransaction((tx) => migrateBlogDesign(tx)), 0);
});
