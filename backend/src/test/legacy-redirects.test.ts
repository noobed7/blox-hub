import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { ready, makeTenant, closeDb } from "./setup";

let T: string;
let EMPTY: string;

before(async () => {
    await ready;
    T = await makeTenant("redirect@example.test");
    EMPTY = await makeTenant("empty@example.test");
    const { recipeBlogSetupService } = await import("@/services/recipeBlogSetupService");
    const { entryService } = await import("@/services/entryService");
    const { categoryService } = await import("@/services/categoryService");
    const { collectionService } = await import("@/services/collectionService");
    const { id } = (await recipeBlogSetupService.setup(T)).collection;
    await collectionService.getCollection(id, T);
    await categoryService.createCategory({ name: "Напитки", collectionId: id } as never, T);
    await categoryService.createCategory({ name: "Салати", collectionId: id } as never, T);
    await entryService.createEntry(id, { title: "Здравословна салата", status: "published" } as never, T);
    await entryService.createEntry(id, { title: "Чернова рецепта" } as never, T);
});
after(closeDb);

const resolve = async (guid: string, path: string) => {
    const { resolveLegacyRedirect } = await import("@/lib/legacy-redirects");
    return resolveLegacyRedirect(guid, path.split("/").filter(Boolean));
};

test("dated WordPress recipe URLs map to the recipe", async () => {
    assert.equal(await resolve(T, "/2023/05/zdravoslovna-salata/"), "/recipes/zdravoslovna-salata");
    // percent-encoded Cyrillic slug as WordPress would emit
    assert.equal(
        await resolve(T, "/2023/05/" + encodeURIComponent("здравословна-салата")),
        "/recipes/zdravoslovna-salata"
    );
});

test("drafts and unknown slugs do not redirect", async () => {
    assert.equal(await resolve(T, "/2023/05/chernova-retsepta"), null);
    assert.equal(await resolve(T, "/2023/05/nope"), null);
});

test("category URLs, with and without pagination", async () => {
    assert.equal(await resolve(T, "/category/salati/"), "/recipes/category/salati");
    assert.equal(await resolve(T, "/category/salati/page/3/"), "/recipes/category/salati?page=3");
    assert.equal(await resolve(T, "/category/salati/page/1/"), "/recipes/category/salati");
    assert.equal(await resolve(T, "/category/salati/page/0/"), null);
    assert.equal(await resolve(T, "/category/salati/page/abc/"), null);
    assert.equal(await resolve(T, "/category/missing/"), null);
});

test("home pagination, feed, contacts and drinks", async () => {
    assert.equal(await resolve(T, "/page/2/"), "/?page=2");
    assert.equal(await resolve(T, "/page/1/"), "/");
    assert.equal(await resolve(T, "/page/99999/"), null);
    assert.equal(await resolve(T, "/feed/"), "/feed.xml");
    assert.equal(await resolve(T, "/contacts/"), "/contacts");
    assert.equal(await resolve(T, "/contact/"), "/contacts");
    assert.equal(await resolve(T, "/drinks/"), "/recipes/category/napitki");
});

test("unrelated and malformed paths return null", async () => {
    assert.equal(await resolve(T, "/something-else"), null);
    assert.equal(await resolve(T, "/2023/05/a/b"), null);
    assert.equal(await resolve(T, "/20/05/zdravoslovna-salata"), null);
    assert.equal(await resolve(T, "/2023/05/%E0%A4%A"), null); // malformed percent-encoding
});

test("redirects never leak across tenants and never point off-site", async () => {
    assert.equal(await resolve(EMPTY, "/2023/05/zdravoslovna-salata"), null);
    assert.equal(await resolve(EMPTY, "/category/salati"), null);
    assert.equal(await resolve(EMPTY, "/contacts"), null);
    assert.equal(await resolve(EMPTY, "/drinks"), null);
    for (const p of ["/2023/05/..%2F..%2Fevil", "/category/%2F%2Fevil.test"]) {
        const r = await resolve(T, p);
        assert.ok(r === null || (r.startsWith("/") && !r.startsWith("//")));
    }
});
