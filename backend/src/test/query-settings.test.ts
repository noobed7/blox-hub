import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { ready, makeTenant, closeDb } from "./setup";
import type { BlogComponent } from "@/render/types";

let T: string;
let EMPTY: string;
let catIds: Record<string, string> = {};

const comp = (id: string, type: string, props: Record<string, unknown> = {}) =>
    ({ id, type, props }) as unknown as BlogComponent;
const query = (q: Record<string, unknown>) => ({ binding: { mode: "query", query: q } });

const run = async (guid: string, components: BlogComponent[], opts: { page?: number; implicit?: boolean; current?: boolean } = {}) => {
    const { resolveQueryResults } = await import("@/lib/public-query-results");
    const { collectionRepository } = await import("@/repository/collectionRepository");
    const collections = await collectionRepository.list(guid);
    return resolveQueryResults(
        guid,
        components,
        {
            collection: opts.current ? collections[0] : undefined,
            pageNum: opts.page ?? 1,
            implicitQuery: opts.implicit ?? false,
        },
        collections
    );
};

before(async () => {
    await ready;
    T = await makeTenant("query@example.test");
    EMPTY = await makeTenant("noqueries@example.test");
    const { recipeBlogSetupService } = await import("@/services/recipeBlogSetupService");
    const { entryService } = await import("@/services/entryService");
    const { categoryService } = await import("@/services/categoryService");
    const { id } = (await recipeBlogSetupService.setup(T)).collection;
    for (const name of ["Салати", "Супи", "Десерти", "Напитки", "Закуски"]) {
        const c = (await categoryService.createCategory({ name, collectionId: id } as never, T)) as { id: string };
        catIds[name] = c.id;
    }
    for (let i = 1; i <= 7; i++) {
        await entryService.createEntry(
            id,
            {
                title: `Рецепта ${i}`,
                status: "published",
                categoryIds: i <= 3 ? [catIds["Салати"]] : [],
            } as never,
            T
        );
    }
    await entryService.createEntry(id, { title: "Чернова" } as never, T);
});
after(closeDb);

test("category-tags honours the limit (the reported bug)", async () => {
    const r = await run(T, [comp("tags", "category-tags", query({ limit: 2 }))]);
    assert.equal(r.tags.categories.length, 2);
    assert.equal(r.tags.total, 5);
});

test("category blocks show every category when no limit is set", async () => {
    const r = await run(T, [
        comp("tags", "category-tags", query({})),
        comp("cards", "category-cards", query({ limit: 3 })),
    ]);
    assert.equal(r.tags.categories.length, 5);
    assert.equal(r.cards.categories.length, 3);
});

test("category blocks work on a static page with no implicit collection", async () => {
    const r = await run(T, [comp("tags", "category-tags", query({}))], { implicit: false, current: false });
    assert.equal(r.tags.categories.length, 5);
    assert.match(r.tags.categories[0].url, /^\/recipes\/.+\/.+/);
});

test("blocks without a binding are left alone on static pages", async () => {
    const r = await run(T, [comp("tags", "category-tags"), comp("grid", "recipe-grid")]);
    assert.deepEqual(r, {});
});

test("lists honour the limit and only show published entries", async () => {
    const r = await run(T, [comp("grid", "recipe-grid", query({ limit: 3 }))]);
    assert.equal(r.grid.entries.length, 3);
    assert.equal(r.grid.total, 7);
    assert.equal(r.grid.totalPages, 3);
});

test("no limit means the default of 12", async () => {
    const r = await run(T, [comp("list", "recipe-list", query({}))]);
    assert.equal(r.list.entries.length, 7);
});

test("popular-recipes uses its own max items", async () => {
    const r = await run(T, [comp("pop", "popular-recipes", { maxItems: 2, ...query({}) })]);
    assert.equal(r.pop.entries.length, 2);
});

test("a pagination block pages the list it names", async () => {
    const comps = [
        comp("grid", "recipe-grid", query({ limit: 3 })),
        comp("pager", "pagination", query({ target: "grid" })),
    ];
    const p1 = await run(T, comps, { page: 1 });
    const p3 = await run(T, comps, { page: 3 });
    assert.equal(p1.grid.entries.length, 3);
    assert.equal(p3.grid.entries.length, 1);
    assert.notEqual(p1.grid.entries[0].id, p3.grid.entries[0].id);
    assert.equal(p3.pager.totalPages, 3);
    assert.equal(p3.pager.page, 3);
});

test("a pagination block with no target pages the first list automatically", async () => {
    const comps = [
        comp("title", "page-header"),
        comp("grid", "recipe-grid", query({ limit: 5 })),
        comp("other", "recipe-list", query({ limit: 2 })),
        comp("pager", "pagination", query({})),
    ];
    const p2 = await run(T, comps, { page: 2 });
    assert.equal(p2.grid.entries.length, 2);
    assert.equal(p2.pager.totalPages, 2);
    // the second list is not paginated
    assert.equal(p2.other.entries.length, 2);
    assert.equal(p2.other.page, 2);
});

test("a list without a pagination block stays on its first page", async () => {
    const r = await run(T, [comp("grid", "recipe-grid", query({ limit: 3 }))], { page: 2 });
    assert.equal(r.grid.entries.length, 3);
    const first = await run(T, [comp("grid", "recipe-grid", query({ limit: 3 }))], { page: 1 });
    assert.deepEqual(r.grid.entries.map((e) => e.id), first.grid.entries.map((e) => e.id));
});

test("category filter narrows the list and its page count", async () => {
    const comps = [
        comp("grid", "recipe-grid", query({ limit: 2, category: "salati" })),
        comp("pager", "pagination", query({})),
    ];
    const r = await run(T, comps);
    assert.equal(r.grid.total, 3);
    assert.equal(r.pager.totalPages, 2);
    const unknown = await run(T, [comp("g", "recipe-grid", query({ category: "nope" }))]);
    assert.equal(unknown.g.entries.length, 0);
});

test("sorting by title works", async () => {
    const r = await run(T, [comp("g", "recipe-list", query({ orderBy: "title", order: "asc", limit: 2 }))]);
    assert.deepEqual(r.g.entries.map((e) => e.title), ["Рецепта 1", "Рецепта 2"]);
});

test("a tenant with no collections resolves to nothing", async () => {
    const r = await run(EMPTY, [comp("tags", "category-tags", query({})), comp("g", "recipe-grid", query({}))]);
    assert.deepEqual(r, {});
});

test("manual blocks are not filled, even on list templates, and pagination skips them", async () => {
    const manual = { binding: { mode: "static" } };
    const r = await run(T, [
        comp("typed", "recipe-grid", manual),
        comp("tags", "category-tags", manual),
        comp("grid", "recipe-grid"),
        comp("pager", "pagination"),
    ], { implicit: true, current: true });
    assert.deepEqual(Object.keys(r).sort(), ["grid", "pager"]);
    assert.equal(r.pager.total, 7);
});
