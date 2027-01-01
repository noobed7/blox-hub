import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { and, eq } from "drizzle-orm";
import { ready, makeTenant, closeDb, testDb } from "./setup";
import * as schema from "@/db/index";

let T: string;
let OTHER: string;
before(async () => {
    await ready;
    T = await makeTenant("setup@example.test");
    OTHER = await makeTenant("other@example.test");
});
after(closeDb);

const snapshot = async (guid: string) => ({
    pages: (await testDb.select().from(schema.pagesTable).where(eq(schema.pagesTable.clientGuid, guid)))
        .map((p) => `${p.slug}:${p.status}:${p.id}`).sort(),
    collections: (await testDb.select().from(schema.collectionsTable)
        .where(eq(schema.collectionsTable.clientGuid, guid))).map((c) => c.id),
    settings: await testDb.select().from(schema.settingsTable).where(eq(schema.settingsTable.clientGuid, guid)),
});

test("setup creates the recipe blog, and a second run changes nothing", async () => {
    const { recipeBlogSetupService } = await import("@/services/recipeBlogSetupService");

    const first = await recipeBlogSetupService.setup(T);
    assert.equal(first.collection.action, "created");
    assert.equal(first.homeSlug.action, "created");
    assert.equal(first.homeSlug.value, "home");
    assert.ok(first.pages.every((p) => p.action === "created"));
    assert.deepEqual(first.pages.map((p) => p.slug).sort(), ["about", "contacts", "home", "recipe-archive", "recipe-single"]);

    const after1 = await snapshot(T);
    // every page: draft + published (templates too, visitors see the published one)
    assert.ok(after1.pages.some((p) => p.startsWith("recipe-archive:draft")));
    assert.ok(after1.pages.some((p) => p.startsWith("recipe-archive:published")));
    assert.ok(after1.pages.some((p) => p.startsWith("home:published")));
    assert.ok(after1.pages.some((p) => p.startsWith("home:draft")));
    assert.equal(after1.collections.length, 1);
    assert.equal(after1.settings[0].language, "bg");
    assert.equal(after1.settings[0].homeSlug, "home");

    const [col] = await testDb.select().from(schema.collectionsTable)
        .where(eq(schema.collectionsTable.clientGuid, T));
    assert.ok(col.archiveTemplatePageId && col.singleTemplatePageId);
    assert.equal(col.basePath, "recipes");
    assert.equal(col.hasCategories, true);
    assert.deepEqual((col.fields as { key: string; type: string }[]).map((f) => `${f.key}:${f.type}`), ["image:image", "recipe:recipe"]);
    const [tpl] = await testDb.select().from(schema.pagesTable).where(eq(schema.pagesTable.id, col.singleTemplatePageId!));
    const types: string[] = [];
    const walk = (l: { type: string; props?: { leftContent?: never[]; rightContent?: never[] } }[]) => l.forEach((c) => {
        types.push(c.type); walk(c.props?.leftContent ?? []); walk(c.props?.rightContent ?? []);
    });
    walk(tpl.content as never);
    assert.equal(types.filter((t) => t === "recipe-details").length, 1);
    assert.ok(!types.includes("ingredients-list") && !types.includes("text-block"));

    const second = await recipeBlogSetupService.setup(T);
    assert.equal(second.collection.action, "existing");
    assert.equal(second.collection.id, first.collection.id);
    assert.equal(second.homeSlug.action, "existing");
    assert.ok(second.pages.every((p) => p.action === "existing"), JSON.stringify(second.pages));
    assert.deepEqual(await snapshot(T), after1);
});

test("setup does not touch other tenants", async () => {
    assert.deepEqual((await snapshot(OTHER)).pages, []);
    assert.equal((await snapshot(OTHER)).collections.length, 0);
});

test("setup does not overwrite an owner's edited page or existing home slug", async () => {
    const { recipeBlogSetupService } = await import("@/services/recipeBlogSetupService");
    const G = await makeTenant("custom@example.test");
    await testDb.insert(schema.settingsTable).values({ clientGuid: G, siteTitle: "Deni", homeSlug: "welcome" });
    await testDb.insert(schema.pagesTable).values({
        clientGuid: G, slug: "about", title: "My own about", status: "draft", content: [],
    });
    const r = await recipeBlogSetupService.setup(G);
    assert.equal(r.homeSlug.value, "welcome");
    assert.equal(r.homeSlug.action, "existing");
    assert.equal(r.pages.find((p) => p.slug === "about")!.action, "existing");
    const [about] = await testDb.select().from(schema.pagesTable)
        .where(and(eq(schema.pagesTable.clientGuid, G), eq(schema.pagesTable.slug, "about")));
    assert.equal(about.title, "My own about");
});

test("setup refuses when the recipes path is taken", async () => {
    const { recipeBlogSetupService } = await import("@/services/recipeBlogSetupService");
    const { collectionService } = await import("@/services/collectionService");
    const G = await makeTenant("conflict@example.test");
    await collectionService.createCollection({ name: "Food", namePlural: "Foods", basePath: "recipes" } as never, G);
    await assert.rejects(() => recipeBlogSetupService.setup(G), { name: "ConflictError" });
    // the transaction rolled back: nothing half-created
    assert.deepEqual((await snapshot(G)).pages, []);
});

test("after setup, her old contact addresses lead to a published contact page", async () => {
    const { recipeBlogSetupService } = await import("@/services/recipeBlogSetupService");
    const { pageRepository } = await import("@/repository/pageRepository");
    const { resolveLegacyRedirect } = await import("@/lib/legacy-redirects");
    const tenant = await makeTenant("contacts@example.test");

    assert.equal(await resolveLegacyRedirect(tenant, ["contact"]), null);
    await recipeBlogSetupService.setup(tenant);

    // /contacts/ is served by the page itself; /contact redirects to it.
    assert.ok(await pageRepository.getPublicBySlug("contacts", tenant));
    assert.equal(await resolveLegacyRedirect(tenant, ["contact"]), "/contacts");
});

test("a recipe blog with no contact page gets the built-in one, unless a page exists", async () => {
    const { usesBuiltInContactPage, resolveLegacyRedirect } = await import("@/lib/legacy-redirects");
    const { recipeBlogSetupService } = await import("@/services/recipeBlogSetupService");
    const tenant = await makeTenant("nocontact@example.test");
    assert.equal(await usesBuiltInContactPage(tenant), false);
    await recipeBlogSetupService.setup(tenant);
    assert.equal(await usesBuiltInContactPage(tenant), false);

    await testDb.delete(schema.pagesTable).where(
        and(eq(schema.pagesTable.clientGuid, tenant), eq(schema.pagesTable.slug, "contacts"))
    );
    assert.equal(await usesBuiltInContactPage(tenant), true);
    assert.equal(await resolveLegacyRedirect(tenant, ["contact"]), "/contacts");
    assert.equal(await resolveLegacyRedirect(tenant, ["contacts"]), null);
});
