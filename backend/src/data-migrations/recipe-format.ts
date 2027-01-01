import { eq, sql } from "drizzle-orm";
import { collectionEntriesTable, collectionsTable, pagesTable } from "@/db/index";
import type { DbOrTx } from "@/db";
import type { BlogComponent } from "@/render/types";
import type { CollectionField } from "@/types/collection";
import type { Component } from "@/types/page";
import { RECIPE_COLLECTION, RECIPE_FIELD, recipeDetailsProps } from "@/lib/recipe-blog-layouts";
import { normalizeRecipe, type Recipe } from "@/types/recipe";
import { legacyToRecipe } from "./legacy-recipe";

const OLD_KEYS = ["body", "prepTime", "servings", "ingredients", "picture"] as const;
const OLD_FIELD_KEYS = new Set<string>(OLD_KEYS);

const LEGACY_BOUND_KEYS = new Set(["ingredients", "body"]);
const LEGACY_BOUND_TYPES = new Set(["ingredients-list", "text-block"]);

const isLegacyRecipeBlock = (c: BlogComponent): boolean => {
    if (!LEGACY_BOUND_TYPES.has(c.type)) return false;
    const binding = (c.props as { binding?: { mode?: string; fields?: Record<string, unknown> } } | undefined)
        ?.binding;
    if (binding?.mode !== "field" || !binding.fields) return false;
    return Object.values(binding.fields).some((v) => typeof v === "string" && LEGACY_BOUND_KEYS.has(v));
};

/**
 * Replaces blocks field-bound to ingredients/body with ONE recipe-details block
 * at the position of the first of them (also inside two-column layouts). Pure:
 * returns null when nothing needs changing (already upgraded or no legacy
 * blocks), so repeated runs are no-ops.
 */
export const upgradeRecipeBlocks = (content: unknown): BlogComponent[] | null => {
    if (!Array.isArray(content)) return null;
    const hasDetails = (list: unknown): boolean =>
        Array.isArray(list) &&
        (list as BlogComponent[]).some((c) => {
            if (!c || typeof c !== "object") return false;
            if (c.type === "recipe-details") return true;
            const p = c.props as Record<string, unknown> | undefined;
            return hasDetails(p?.leftContent) || hasDetails(p?.rightContent);
        });
    if (hasDetails(content)) return null;

    let replaced = false;
    const convert = (list: BlogComponent[]): BlogComponent[] => {
        const out: BlogComponent[] = [];
        for (const c of list) {
            if (c && typeof c === "object" && isLegacyRecipeBlock(c)) {
                if (!replaced) {
                    replaced = true;
                    out.push({ id: "recipe", type: "recipe-details", props: recipeDetailsProps(), order: 0 });
                }
                continue;
            }
            const p = c?.props as Record<string, unknown> | undefined;
            if (p && (Array.isArray(p.leftContent) || Array.isArray(p.rightContent))) {
                out.push({
                    ...c,
                    props: {
                        ...p,
                        ...(Array.isArray(p.leftContent) ? { leftContent: convert(p.leftContent as BlogComponent[]) } : {}),
                        ...(Array.isArray(p.rightContent) ? { rightContent: convert(p.rightContent as BlogComponent[]) } : {}),
                    },
                });
                continue;
            }
            out.push(c);
        }
        return out.map((c, order) => ({ ...c, order }));
    };
    const next = convert(content as BlogComponent[]);
    return replaced ? next : null;
};


export const recipeEntryData = (data: Record<string, unknown>): Record<string, unknown> => {
    const next: Record<string, unknown> = { ...data };
    const recipe = normalizeRecipe(data.recipe) ?? normalizeRecipe(legacyToRecipe(data));
    if (!next.image && typeof next.picture === "string") next.image = next.picture;
    for (const key of OLD_KEYS) delete next[key];
    if (!data.recipe) delete next.tags; // importer input, now recipe.tags
    if (recipe) next.recipe = recipe;
    return next;
};

const upgradeFields = (fields: CollectionField[]): CollectionField[] | null => {
    if (!fields.some((f) => OLD_FIELD_KEYS.has(f.key))) return null;
    const kept = fields.filter((f) => !OLD_FIELD_KEYS.has(f.key));
    return kept.some((f) => f.type === "recipe") ? kept : [...kept, RECIPE_FIELD];
};

/**
 * Moves every recipe collection, entry and template to the single recipe format.
 * Safe to run repeatedly. Original entry data is copied to recipe_data_backup
 * before it is changed, because the conversion drops text formatting.
 */
export const migrateRecipeFormat = async (tx: DbOrTx) => {
    await tx.execute(sql`create table if not exists recipe_data_backup (
        entry_id uuid primary key, data jsonb not null, saved_at timestamp not null default now())`);
    const done = { entries: 0, collections: 0, pages: 0 };

    const collections = await tx.select().from(collectionsTable).where(eq(collectionsTable.slug, RECIPE_COLLECTION.slug));
    for (const collection of collections) {
        const entries = await tx.select().from(collectionEntriesTable)
            .where(eq(collectionEntriesTable.collectionId, collection.id));
        for (const entry of entries) {
            const data = (entry.data ?? {}) as Record<string, unknown>;
            if (!OLD_KEYS.some((key) => key in data)) continue;
            await tx.execute(sql`insert into recipe_data_backup (entry_id, data)
                values (${entry.id}, ${JSON.stringify(data)}::jsonb) on conflict do nothing`);
            await tx.update(collectionEntriesTable).set({ data: recipeEntryData(data) })
                .where(eq(collectionEntriesTable.id, entry.id));
            done.entries++;
        }
        const fields = upgradeFields(collection.fields as CollectionField[]);
        if (fields) {
            await tx.update(collectionsTable).set({ fields }).where(eq(collectionsTable.id, collection.id));
            done.collections++;
        }
    }

    // Only recipe templates: another collection may have its own "body" field.
    const pages = await tx.select().from(pagesTable);
    const assigned = new Set(collections.map((c) => c.singleTemplatePageId));
    const templates = new Set(
        pages.filter((p) => assigned.has(p.id)).map((p) => `${p.clientGuid}/${p.slug}`)
    );
    const recipeTenants = new Set(collections.map((c) => c.clientGuid));
    for (const page of pages) {
        const isTemplate = templates.has(`${page.clientGuid}/${page.slug}`)
            || (recipeTenants.has(page.clientGuid) && ["recipe-single", "standard-recipe-page"].includes(page.slug));
        if (!isTemplate) continue;
        const content = upgradeRecipeBlocks(page.content);
        if (!content) continue;
        await tx.update(pagesTable).set({ content: content as unknown as Component[] }).where(eq(pagesTable.id, page.id));
        done.pages++;
    }
    return done;
};

// ------------------------------------------------ re-derive converted recipes

const LINK_MARKUP = /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g;
/** "[words](url)" back to the old "words (url)" form. */
const oldLinks = (v: unknown): unknown =>
    typeof v === "string"
        ? v.replace(LINK_MARKUP, "$1 ($2)")
        : Array.isArray(v)
          ? v.map(oldLinks)
          : v && typeof v === "object"
            ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, oldLinks(x)]))
            : v;

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * True when `current` still is what the first converter produced from the
 * backup, so nobody has edited it: the derived recipe with links written the
 * old way has the same text, steps and timings, and its photos (in any
 * position) are exactly the old flat photo list.
 */
export const isUneditedConversion = (current: Recipe, derived: Recipe): boolean => {
    const d = oldLinks(derived) as Recipe;
    const text = (r: Recipe) => ({
        intro: r.intro, prepMinutes: r.prepMinutes, cookMinutes: r.cookMinutes, servings: r.servings,
        ingredientGroups: r.ingredientGroups, stepGroups: r.stepGroups, notes: r.notes, videoUrl: r.videoUrl,
    });
    const photos = (r: Recipe) => [...r.introPhotos, ...r.ingredientPhotos, ...r.photos].sort();
    return sameJson(text(current), text(d)) && sameJson(photos(current), photos(d));
};

/**
 * Re-derives converted recipes from recipe_data_backup with the current
 * converter (photo positions, link markup, tags). An entry is only replaced
 * when isUneditedConversion holds; tags already on the entry are kept. Entries
 * whose recipe differs (edited by hand) are counted as skipped and left alone.
 * Idempotent: a second run derives the same recipe and writes nothing.
 */
export const rederiveRecipes = async (tx: DbOrTx) => {
    const done = { rederived: 0, skipped: 0 };
    const exists = await tx.execute(sql`select to_regclass('recipe_data_backup') as t`);
    if (!(exists as unknown as { rows: { t: string | null }[] }).rows[0]?.t) return done;
    const rows = (await tx.execute(sql`select entry_id, data from recipe_data_backup`)) as unknown as {
        rows: { entry_id: string; data: Record<string, unknown> }[];
    };
    for (const row of rows.rows) {
        const [entry] = await tx.select().from(collectionEntriesTable).where(eq(collectionEntriesTable.id, row.entry_id));
        if (!entry) continue;
        const data = (entry.data ?? {}) as Record<string, unknown>;
        const current = normalizeRecipe(data.recipe);
        const derived = normalizeRecipe(legacyToRecipe(row.data));
        if (!current || !derived) continue;
        if (!isUneditedConversion(current, derived)) {
            if (!sameJson(current, derived)) done.skipped++;
            continue;
        }
        const next: Recipe = { ...derived, tags: current.tags.length ? current.tags : derived.tags };
        if (sameJson(next, current)) continue;
        await tx.update(collectionEntriesTable).set({ data: { ...data, recipe: next } })
            .where(eq(collectionEntriesTable.id, entry.id));
        done.rederived++;
    }
    return done;
};
