import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { ready, makeTenant, closeDb } from "./setup";
import type { BlogComponent } from "@/render/types";

let T: string;
let OTHER: string;
let colId: string;
let otherColId: string;
let foreignColId: string;

before(async () => {
    await ready;
    T = await makeTenant("sub-a@example.test");
    OTHER = await makeTenant("sub-b@example.test");
    const { collectionService } = await import("@/services/collectionService");
    const mk = async (name: string, tenant: string) =>
        (await collectionService.createCollection({ name, namePlural: `${name}s`, fields: [] } as never, tenant)).id;
    colId = await mk("Recipe", T);
    otherColId = await mk("Story", T);
    foreignColId = await mk("Recipe", OTHER);
});
after(closeDb);

test("parents: same tenant, compatible collection, one level, no cycles", async () => {
    const { categoryService: s } = await import("@/services/categoryService");
    const { BadRequestError, ConflictError } = await import("@/lib/errors");
    const parent = await s.createCategory({ name: "Dessert", collectionId: colId }, T);
    const global = await s.createCategory({ name: "Seasonal" }, T);
    const child = await s.createCategory({ name: "Cake", collectionId: colId, parentId: parent.id }, T);
    assert.equal(child.parentId, parent.id);
    assert.equal((await s.createCategory({ name: "Summer", collectionId: colId, parentId: global.id }, T)).parentId, global.id);

    const foreign = await s.createCategory({ name: "Foreign", collectionId: foreignColId }, OTHER);
    const bad = (input: object) => assert.rejects(s.createCategory({ name: "X", collectionId: colId, ...input }, T), BadRequestError);
    await bad({ parentId: foreign.id });
    await bad({ parentId: child.id });
    await bad({ parentId: parent.id, collectionId: otherColId });
    await bad({ parentId: parent.id, collectionId: null });

    await assert.rejects(s.updateCategory(parent.id, { parentId: parent.id }, T), BadRequestError);
    await assert.rejects(s.updateCategory(parent.id, { parentId: child.id }, T), BadRequestError);
    await assert.rejects(s.updateCategory(parent.id, { parentId: global.id }, T), BadRequestError);
    await assert.rejects(s.updateCategory(parent.id, { collectionId: otherColId }, T), ConflictError);
    await assert.rejects(s.updateCategory(child.id, { collectionId: otherColId }, T), BadRequestError);

    // Unchanged saves and widening the parent to every collection are fine.
    await s.updateCategory(child.id, { parentId: parent.id }, T);
    await s.updateCategory(parent.id, { collectionId: null }, T);
    assert.equal((await s.updateCategory(child.id, { parentId: null }, T)).parentId, null);
});

test("a parent covers its subcategories' entries; deleting it keeps them", async () => {
    const { categoryService: s } = await import("@/services/categoryService");
    const { entryService } = await import("@/services/entryService");
    const { collectionService } = await import("@/services/collectionService");
    const { resolveQueryResults, resolveCategoryLinks } = await import("@/lib/public-query-results");
    const { categoryRepository } = await import("@/repository/categoryRepository");

    const soups = await s.createCategory({ name: "Soups", collectionId: colId }, T);
    const cold = await s.createCategory({ name: "Cold", collectionId: colId, parentId: soups.id }, T);
    const mk = (title: string, categoryIds: string[]) =>
        entryService.createEntry(colId, { title, status: "published", data: {}, categoryIds } as never, T);
    await mk("Broth", [soups.id]);
    await mk("Tarator", [cold.id]);
    await mk("Both", [soups.id, cold.id]);

    const titles = async (categoryId: string) =>
        (await entryService.listEntries(colId, T, { categoryId, page: 1, limit: 20 })).entries.map((e) => e.title).sort();
    assert.deepEqual(await titles(soups.id), ["Both", "Broth", "Tarator"]);
    assert.deepEqual(await titles(cold.id), ["Both", "Tarator"]);
    const pub = await entryService.listPublicEntries("recipe", T, { categorySlug: "soups", page: 1, limit: 20 });
    assert.equal(pub.total, 3);

    const collections = [(await collectionService.getCollection(colId, T)) as never];
    const block = (id: string, query: object) =>
        ({ id, type: "category-tags", order: 0, props: { binding: { mode: "query", query } } }) as unknown as BlogComponent;
    const res = await resolveQueryResults(
        T,
        [block("top", {}), block("all", { includeSubcategories: true })],
        { pageNum: 1, implicitQuery: false },
        collections
    );
    assert.ok(!res.top.categories.some((c) => c.slug === "cold"));
    assert.ok(res.all.categories.some((c) => c.slug === "cold"));

    const col = collections[0] as never;
    const row = async (id: string) => (await categoryRepository.getById(id, T))!;
    const up = await resolveCategoryLinks(T, col, await row(soups.id));
    assert.deepEqual(up.subcategories.map((c) => c.name), ["Cold"]);
    assert.equal((await resolveCategoryLinks(T, col, await row(cold.id))).parent?.name, "Soups");
    // Another tenant sees neither the parent nor the children.
    assert.deepEqual(await resolveCategoryLinks(OTHER, col, await row(soups.id)), { parent: undefined, subcategories: [] });

    await s.deleteCategory(soups.id, T);
    assert.equal((await row(cold.id)).parentId, null);
    assert.deepEqual(await titles(cold.id), ["Both", "Tarator"]);
});
