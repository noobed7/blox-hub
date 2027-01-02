import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { ready, makeTenant, closeDb } from "./setup";

let T: string;
let OTHER: string;

before(async () => {
    await ready;
    T = await makeTenant("cats@example.test");
    OTHER = await makeTenant("other-cats@example.test");
});
after(closeDb);

test("global categories are usable in every collection, and a category can be moved", async () => {
    const { categoryService } = await import("@/services/categoryService");
    const { collectionService } = await import("@/services/collectionService");
    const { entryService } = await import("@/services/entryService");
    const mk = (name: string, tenant = T) =>
        collectionService.createCollection({ name, namePlural: name, fields: [] } as never, tenant);
    const a = await mk("Alpha");
    const b = await mk("Beta");
    const foreign = await mk("Gamma", OTHER);

    const global = await categoryService.createCategory({ name: "Everywhere" }, T);
    const own = await categoryService.createCategory({ name: "Own", collectionId: a.id }, T);
    const names = async (id: string) => (await categoryService.listCategories(T, id)).map((c) => c.name);
    assert.deepEqual(await names(a.id), ["Everywhere", "Own"]);
    assert.deepEqual(await names(b.id), ["Everywhere"]);

    await entryService.createEntry(a.id, { title: "One", status: "published", data: {}, categoryIds: [own.id, global.id] }, T);
    const listed = await entryService.listPublicEntries(a.slug, T, { categorySlug: global.slug, page: 1, limit: 10 });
    assert.equal(listed.total, 1);

    await assert.rejects(categoryService.updateCategory(own.id, { collectionId: b.id }, T), /another collection/);
    await assert.rejects(categoryService.updateCategory(own.id, { collectionId: foreign.id }, T), /Collection not found/);
    await assert.rejects(categoryService.updateCategory(own.id, { collectionId: null }, OTHER), /Category not found/);

    assert.equal((await categoryService.updateCategory(own.id, { collectionId: null }, T)).collectionId, null);
    assert.equal((await categoryService.updateCategory(own.id, { collectionId: a.id }, T)).collectionId, a.id);

    // Global categories alone do not block deleting a collection.
    await collectionService.deleteCollection(b.id, T);
});
