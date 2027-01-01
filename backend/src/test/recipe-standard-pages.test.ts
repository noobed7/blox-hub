import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { ready, makeTenant, closeDb, testDb } from "./setup";
import * as schema from "@/db/index";
import type { BlogComponent } from "@/render/types";

let T: string;
let collectionId: string;
const cats: Record<string, string> = {};
const entries: Record<string, string> = {};

before(async () => {
    await ready;
    T = await makeTenant("standard@example.test");
    const { recipeBlogSetupService } = await import("@/services/recipeBlogSetupService");
    const { entryService } = await import("@/services/entryService");
    const { categoryService } = await import("@/services/categoryService");
    collectionId = (await recipeBlogSetupService.setup(T)).collection.id;
    // Simulate the bug: both templates are copies of the (styled) home page.
    const [home] = await testDb.select().from(schema.pagesTable).where(eq(schema.pagesTable.slug, "home"));
    const styledHeader = { id: "h", type: "header", order: 0, props: { title: "Styled", backgroundColor: "#abcdef" } };
    await testDb.update(schema.pagesTable).set({ content: [styledHeader, ...(home.content as object[])] as never })
        .where(eq(schema.pagesTable.clientGuid, T));
    for (const name of ["Салати", "Супи"]) {
        cats[name] = ((await categoryService.createCategory({ name, collectionId } as never, T)) as { id: string }).id;
    }
    for (const [title, cat] of [["Шопска", "Салати"], ["Зелева", "Салати"], ["Таратор", "Супи"]] as const) {
        const e = (await entryService.createEntry(collectionId, {
            title, status: "published", categoryIds: [cats[cat]],
            data: { ingredients: [{ text: `продукт за ${title}` }], body: `<p>тяло ${title}</p>` },
        } as never, T)) as { id: string };
        entries[title] = e.id;
    }
});
after(closeDb);

test("useStandardPages creates new pages, reuses home styling, and is idempotent", async () => {
    const { recipeBlogSetupService } = await import("@/services/recipeBlogSetupService");
    const before = await testDb.select().from(schema.pagesTable).where(eq(schema.pagesTable.clientGuid, T));
    const first = await recipeBlogSetupService.useStandardPages(T);
    assert.equal(first.collection.action, "updated");
    assert.ok(first.pages.every((p) => p.action === "created"));
    assert.ok(first.reused.includes("header"));

    const [col] = await testDb.select().from(schema.collectionsTable).where(eq(schema.collectionsTable.id, collectionId));
    const list = await testDb.select().from(schema.pagesTable).where(eq(schema.pagesTable.id, col.archiveTemplatePageId!));
    assert.equal(list[0].slug, "standard-recipe-list");
    const header = (list[0].content as BlogComponent[]).find((c) => c.type === "header")!;
    assert.equal((header.props as { backgroundColor: string }).backgroundColor, "#abcdef");

    const mid = await testDb.select().from(schema.pagesTable).where(eq(schema.pagesTable.clientGuid, T));
    // old pages untouched: all previous rows still present with same content
    for (const b of before) assert.deepEqual(mid.find((p) => p.id === b.id)?.content, b.content);

    const second = await recipeBlogSetupService.useStandardPages(T);
    assert.equal(second.collection.action, "existing");
    assert.ok(second.pages.every((p) => p.action === "existing"));
    const after2 = await testDb.select().from(schema.pagesTable).where(eq(schema.pagesTable.clientGuid, T));
    assert.equal(after2.length, mid.length);
});

const loadTemplate = async (kind: "archive" | "single") => {
    const [col] = await testDb.select().from(schema.collectionsTable).where(eq(schema.collectionsTable.id, collectionId));
    const id = kind === "archive" ? col.archiveTemplatePageId! : col.singleTemplatePageId!;
    const [page] = await testDb.select().from(schema.pagesTable).where(eq(schema.pagesTable.id, id));
    return { components: page.content as BlogComponent[], collection: col };
};

test("list page: all recipes on the archive, filtered by category on category URLs, popular stays global", async () => {
    const { resolveQueryResults } = await import("@/lib/public-query-results");
    const { collectionRepository } = await import("@/repository/collectionRepository");
    const { categoryRepository } = await import("@/repository/categoryRepository");
    const { components } = await loadTemplate("archive");
    const collections = await collectionRepository.list(T);
    const collection = collections.find((c) => c.id === collectionId)!;

    const all = await resolveQueryResults(T, components, { collection, pageNum: 1, implicitQuery: true }, collections);
    assert.equal(all.grid.total, 3);
    assert.equal(all.categories.categories.length, 2);

    const salads = (await categoryRepository.getBySlug("салати", T, collectionId))
        ?? (await categoryRepository.list(T, collectionId)).find((c) => c.id === cats["Салати"])!;
    const filtered = await resolveQueryResults(T, components, { collection, category: salads, pageNum: 1, implicitQuery: true }, collections);
    assert.equal(filtered.grid.total, 2);
    assert.ok(filtered.grid.entries.every((e) => e.categories.some((c) => c.id === cats["Салати"])));
    assert.equal(filtered.popular.total, 3);
});

test("category default applies to bindings that name no category", async () => {
    const { resolveQueryResults } = await import("@/lib/public-query-results");
    const { collectionRepository } = await import("@/repository/collectionRepository");
    const { categoryRepository } = await import("@/repository/categoryRepository");
    const collections = await collectionRepository.list(T);
    const collection = collections[0];
    const soups = (await categoryRepository.list(T, collectionId)).find((c) => c.id === cats["Супи"])!;
    const comps = [
        { id: "g", type: "recipe-grid", props: { binding: { mode: "query", query: {} } } },
        { id: "p", type: "popular-recipes", props: { binding: { mode: "query", query: {} } } },
    ] as unknown as BlogComponent[];
    const r = await resolveQueryResults(T, comps, { collection, category: soups, pageNum: 1, implicitQuery: true }, collections);
    assert.equal(r.g.total, 1);
    assert.equal(r.p.total, 3);
});

test("single page: bound blocks render the chosen recipe", async () => {
    const { applyBinding } = await import("@/render/schema");
    const { toEntryView } = await import("@/lib/public-query-results");
    const { entryRepository } = await import("@/repository/entryRepository");
    const { components, collection } = await loadTemplate("single");
    const flat: BlogComponent[] = [];
    const walk = (l: BlogComponent[]) => l.forEach((c) => {
        flat.push(c);
        const p = c.props as { leftContent?: BlogComponent[]; rightContent?: BlogComponent[] };
        walk(p.leftContent ?? []); walk(p.rightContent ?? []);
    });
    walk(components);
    assert.ok(flat.some((c) => c.type === "comments-section"));
    assert.ok(flat.some((c) => c.type === "popular-recipes"));
    assert.ok(flat.some((c) => c.type === "recipe-details"));
    assert.ok(!flat.some((c) => c.type === "ingredients-list" || c.type === "text-block"));

    for (const title of ["Шопска", "Таратор"]) {
        const row = (await entryRepository.getBySlug(collection.id, (await entryRepository.getById(entries[title], T))!.slug, T, "published"))!;
        const ctx = { entry: toEntryView(collection as never, row, []), collection: undefined, results: {}, page: 1 };
        const out = (type: string) => {
            const c = flat.find((x) => x.type === type)!;
            return applyBinding(c as never, ctx as never);
        };
        assert.equal(out("page-header").title, title);
        const details = out("recipe-details") as { binding?: { mode: string } };
        assert.equal(details.binding?.mode, "field");
    }
});

test("upgradeRecipeBlocks swaps legacy bound blocks for one recipe-details, in place, incl. columns", async () => {
    const { upgradeRecipeBlocks } = await import("@/services/recipeBlogSetupService");
    const legacy = (id: string, type: string, field: string): BlogComponent => ({
        id, type: type as never, order: 0,
        props: { binding: { mode: "field", fields: { content: field, items: field } } },
    });
    const styled = { id: "t", type: "page-header", order: 0, props: { title: "x", color: "red" } } as BlogComponent;
    const content: BlogComponent[] = [
        { id: "h", type: "header", order: 0, props: { a: 1 } } as BlogComponent,
        {
            id: "cols", type: "two-column-layout", order: 1,
            props: { leftWidth: 70, leftContent: [styled, legacy("i", "ingredients-list", "ingredients"), legacy("b", "text-block", "body")], rightContent: [] },
        } as unknown as BlogComponent,
        // a text block bound to another field must survive
        legacy("other", "text-block", "summary"),
    ];
    const out = upgradeRecipeBlocks(content)!;
    const left = (out[1].props as { leftContent: BlogComponent[] }).leftContent;
    assert.deepEqual(left.map((c) => c.type), ["page-header", "recipe-details"]);
    assert.deepEqual(left[0].props, styled.props);
    assert.deepEqual(left.map((c) => c.order), [0, 1]);
    assert.equal(out[2].id, "other");
    assert.equal(upgradeRecipeBlocks(out), null, "second pass is a no-op");
    assert.equal(upgradeRecipeBlocks([styled]), null);
});

test("useStandardPages upgrades fields and draft+published templates of an old account, keeps entry data", async () => {
    const { recipeBlogSetupService, STANDARD_SINGLE_SLUG } = await import("@/services/recipeBlogSetupService");
    const { PAGE_STATUS } = await import("@/constants/pageStatus");
    const G = await makeTenant("legacy-upgrade@example.test");
    const legacyFields = [
        { key: "image", label: "Снимка", type: "image" },
        { key: "body", label: "Приготвяне", type: "richtext" },
        { key: "prepTime", label: "Време", type: "text" },
        { key: "servings", label: "Порции", type: "text" },
        { key: "ingredients", label: "Продукти", type: "list" },
        { key: "chefTip", label: "Съвет", type: "text" },
    ];
    const setupResult = await recipeBlogSetupService.setup(G);
    await testDb.update(schema.collectionsTable).set({ fields: legacyFields as never })
        .where(eq(schema.collectionsTable.id, setupResult.collection.id));
    const { entryService } = await import("@/services/entryService");
    const data = { ingredients: [{ text: "сол" }], body: "<p>тяло</p>", prepTime: "10", servings: "2", chefTip: "t" };
    const entry = (await entryService.createEntry(setupResult.collection.id, {
        title: "Стара", status: "published", categoryIds: [], data,
    } as never, G)) as { id: string };

    // An old-layout standard page, present as draft AND published, assigned to the collection.
    const oldLayout = [
        { id: "h", type: "header", order: 0, props: { title: "S" } },
        { id: "i", type: "ingredients-list", order: 1, props: { binding: { mode: "field", fields: { items: "ingredients" } } } },
        { id: "b", type: "text-block", order: 2, props: { binding: { mode: "field", fields: { content: "body" } } } },
        { id: "c", type: "comments-section", order: 3, props: {} },
    ];
    const base = { clientGuid: G, slug: STANDARD_SINGLE_SLUG, title: "Std", content: oldLayout as never };
    const [draft] = await testDb.insert(schema.pagesTable).values({ ...base, status: PAGE_STATUS.DRAFT }).returning();
    await testDb.insert(schema.pagesTable).values({ ...base, status: PAGE_STATUS.PUBLISHED, publishedOn: new Date() });
    await testDb.update(schema.collectionsTable).set({ singleTemplatePageId: draft.id })
        .where(eq(schema.collectionsTable.id, setupResult.collection.id));

    const first = await recipeBlogSetupService.useStandardPages(G);
    assert.equal(first.fields.action, "updated");
    assert.deepEqual(first.fields.added, ["recipe"]);
    assert.deepEqual(first.fields.removed.sort(), ["body", "ingredients", "prepTime", "servings"]);
    assert.equal(first.upgradedTemplates, 2);

    const [col] = await testDb.select().from(schema.collectionsTable).where(eq(schema.collectionsTable.id, setupResult.collection.id));
    assert.deepEqual((col.fields as { key: string }[]).map((f) => f.key), ["image", "chefTip", "recipe"]);
    const rows = await testDb.select().from(schema.pagesTable)
        .where(eq(schema.pagesTable.slug, STANDARD_SINGLE_SLUG));
    for (const r of rows.filter((x) => x.clientGuid === G)) {
        assert.deepEqual((r.content as BlogComponent[]).map((c) => c.type), ["header", "recipe-details", "comments-section"]);
    }
    const [e] = await testDb.select().from(schema.collectionEntriesTable).where(eq(schema.collectionEntriesTable.id, entry.id));
    assert.deepEqual(e.data, data);

    const second = await recipeBlogSetupService.useStandardPages(G);
    assert.equal(second.fields.action, "existing");
    assert.equal(second.upgradedTemplates, 0);
    assert.equal(second.collection.action, "existing");
});
