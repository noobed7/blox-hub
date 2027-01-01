import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { eq, sql } from "drizzle-orm";
import { ready, makeTenant, closeDb, testDb } from "./setup";
import * as schema from "@/db/index";
import { legacyToRecipe } from "@/data-migrations/legacy-recipe";
import { recipeEntryData } from "@/data-migrations/recipe-format";

before(() => ready);
after(closeDb);

const img = (n: string) => `<figure><img src="https://x.test/${n}.jpg"/></figure>`;
const body =
    `<p>Вкусна <a href="https://example.test/more">още тук</a>, виж https://plain.test/x.</p>${img("a")}` +
    `<p><strong><em>Нужните продукти:</em></strong></p>${img("b")}` +
    `<p>Включете фурната на 180 градуса.</p>${img("c")}<p>Сервирайте.</p>${img("d")}`;
const legacy = { image: "https://x.test/cover.jpg", body, ingredients: [{ text: "2 яйца" }], tags: ["lowcarb", " lowcarb ", "бърза"] };

test("photos keep their place, links keep their words, tags come along", () => {
    const r = legacyToRecipe(legacy)!;
    assert.deepEqual(r.introPhotos, ["https://x.test/a.jpg"]);
    assert.deepEqual(r.ingredientPhotos, ["https://x.test/b.jpg"]);
    assert.deepEqual(r.photos, []);
    assert.equal(r.stepGroups[0].steps[0].image, "https://x.test/c.jpg");
    assert.equal(r.stepGroups[0].steps[1].image, "https://x.test/d.jpg");
    assert.match(r.intro, /\[още тук\]\(https:\/\/example\.test\/more\)/);
    assert.match(r.intro, /виж https:\/\/plain\.test\/x\./);
    assert.deepEqual(r.tags, ["lowcarb", "бърза"]);
    assert.ok(!("tags" in recipeEntryData(legacy)));
    assert.deepEqual((recipeEntryData(legacy).recipe as { tags: string[] }).tags, ["lowcarb", "бърза"]);
});

test("re-deriving fixes untouched conversions, spares edited ones, and is idempotent", async () => {
    const { rederiveRecipes } = await import("@/data-migrations/recipe-format");
    const { withTransaction } = await import("@/db");
    await testDb.execute(sql`create table if not exists recipe_data_backup (
        entry_id uuid primary key, data jsonb not null, saved_at timestamp not null default now())`);
    const T = await makeTenant("rederive@example.test");
    const [col] = await testDb.insert(schema.collectionsTable).values({
        clientGuid: T, name: "Рецепта", namePlural: "Рецепти", slug: "recipe", basePath: "recipes",
        fields: [{ key: "recipe", label: "Recipe", type: "recipe" as never }],
    }).returning();
    // What the first converter stored: flat photos, "words (url)" links, no tags.
    const oldStyle = (over: object = {}) => {
        const r = legacyToRecipe(legacy)!;
        const old = {
            ...r, intro: r.intro.replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1 ($2)"),
            introPhotos: undefined, ingredientPhotos: undefined, tags: undefined,
            photos: ["https://x.test/a.jpg", "https://x.test/b.jpg"], ...over,
        };
        return JSON.parse(JSON.stringify(old));
    };
    const add = async (slug: string, recipe: unknown, withBackup = true) => {
        const [e] = await testDb.insert(schema.collectionEntriesTable)
            .values({ clientGuid: T, collectionId: col.id, slug, title: slug, data: { recipe } }).returning();
        if (withBackup) await testDb.execute(sql`insert into recipe_data_backup (entry_id, data) values (${e.id}, ${JSON.stringify(legacy)}::jsonb)`);
        return e;
    };
    const fresh = await add("fresh", { ...oldStyle(), tags: ["mine"] });
    const edited = await add("edited", oldStyle({ notes: "my own note" }));
    const nobackup = await add("nobackup", oldStyle(), false);
    const read = async (id: string) =>
        ((await testDb.select().from(schema.collectionEntriesTable).where(eq(schema.collectionEntriesTable.id, id)))[0].data as { recipe: any }).recipe;
    const editedBefore = await read(edited.id);

    const first = await withTransaction((tx) => rederiveRecipes(tx));
    assert.ok(first.rederived >= 1);
    const f = await read(fresh.id);
    assert.deepEqual(f.introPhotos, ["https://x.test/a.jpg"]);
    assert.deepEqual(f.ingredientPhotos, ["https://x.test/b.jpg"]);
    assert.deepEqual(f.photos, []);
    assert.deepEqual(f.tags, ["mine"]);
    assert.match(f.intro, /\[още тук\]\(/);
    assert.deepEqual(await read(edited.id), editedBefore);
    assert.deepEqual((await read(nobackup.id)).photos.length, 2);

    const second = await withTransaction((tx) => rederiveRecipes(tx));
    assert.equal(second.rederived, 0);
    assert.deepEqual(await read(fresh.id), f);
});
