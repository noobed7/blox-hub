import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { eq, sql } from "drizzle-orm";
import { ready, makeTenant, closeDb, testDb } from "./setup";
import * as schema from "@/db/index";

before(() => ready);
after(closeDb);

const body = `<p>Вкусна <a href="https://example.test/more">още тук</a>.</p><p><strong><em>Нужните продукти:</em></strong></p><p>Включете фурната на 180 градуса.</p>`;
const oldData = { image: "https://x.test/a.jpg", picture: "https://x.test/a.jpg", body, prepTime: "20 мин", servings: "4", ingredients: [{ text: "2 яйца" }] };
const bound = (id: string, type: string, key: string) => ({ id, type, order: 0, props: { binding: { mode: "field", fields: { x: key } } } });

test("converts entries, fields and templates once, keeping a backup and other collections", async () => {
    const { migrateRecipeFormat } = await import("@/data-migrations/recipe-format");
    const { withTransaction } = await import("@/db");
    const T = await makeTenant("migrate@example.test");
    const page = async (slug: string, content: unknown[]) => (await testDb.insert(schema.pagesTable)
        .values({ clientGuid: T, slug, title: slug, content: content as never, status: "draft", editedOn: new Date() }).returning())[0];
    const template = await page("my-template", [
        { id: "c", type: "two-column-layout", order: 0, props: { leftContent: [bound("i", "ingredients-list", "ingredients"), bound("b", "text-block", "body")], rightContent: [] } },
    ]);
    const other = await page("event-template", [bound("b", "text-block", "body")]);
    const [col] = await testDb.insert(schema.collectionsTable).values({
        clientGuid: T, name: "Рецепта", namePlural: "Рецепти", slug: "recipe", basePath: "recipes",
        singleTemplatePageId: template.id,
        fields: ["image", "body", "prepTime", "servings", "ingredients", "mine"].map((key) => ({ key, label: key, type: "text" as const })),
    }).returning();
    const [entry] = await testDb.insert(schema.collectionEntriesTable)
        .values({ clientGuid: T, collectionId: col.id, slug: "r", title: "R", data: oldData }).returning();

    assert.deepEqual(await withTransaction((tx) => migrateRecipeFormat(tx)), { entries: 1, collections: 1, pages: 1 });

    const [after1] = await testDb.select().from(schema.collectionEntriesTable).where(eq(schema.collectionEntriesTable.id, entry.id));
    const data = after1.data as { recipe: { intro: string; prepMinutes: number; servings: string; ingredientGroups: { items: string[] }[]; stepGroups: { steps: { text: string }[] }[] } };
    assert.deepEqual(Object.keys(after1.data as object).sort(), ["image", "recipe"]);
    assert.match(data.recipe.intro, /\[още тук\]\(https:\/\/example\.test\/more\)/);
    assert.equal(data.recipe.prepMinutes, 20);
    assert.equal(data.recipe.servings, "4");
    assert.deepEqual(data.recipe.ingredientGroups[0].items, ["2 яйца"]);
    assert.equal(data.recipe.stepGroups[0].steps[0].text, "Включете фурната на 180 градуса.");

    const [c] = await testDb.select().from(schema.collectionsTable).where(eq(schema.collectionsTable.id, col.id));
    assert.deepEqual((c.fields as { key: string }[]).map((f) => f.key), ["image", "mine", "recipe"]);

    const pages = await testDb.select().from(schema.pagesTable).where(eq(schema.pagesTable.clientGuid, T));
    assert.match(JSON.stringify(pages.find((p) => p.id === template.id)!.content), /recipe-details/);
    assert.deepEqual(pages.find((p) => p.id === other.id)!.content, other.content);

    const backup = await testDb.execute(sql`select data from recipe_data_backup where entry_id = ${entry.id}`);
    assert.equal((backup as unknown as { rows: { data: { body: string } }[] }).rows[0].data.body, body);

    assert.deepEqual(await withTransaction((tx) => migrateRecipeFormat(tx)), { entries: 0, collections: 0, pages: 0 });
});
