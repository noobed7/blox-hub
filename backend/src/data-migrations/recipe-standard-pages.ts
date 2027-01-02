import { eq } from "drizzle-orm";
import { collectionsTable, pagesTable } from "@/db/index";
import type { DbOrTx } from "@/db";
import type { BlogComponent } from "@/render/types";
import type { Component } from "@/types/page";
import { RECIPE_COLLECTION, bylineMetaProps, categoriesMetaProps, likeProps, shareProps } from "@/lib/recipe-blog-layouts";

type Props = Record<string, unknown>;
const propsOf = (c: BlogComponent): Props => (c.props ?? {}) as Props;
const children = (c: BlogComponent): BlogComponent[][] =>
    [propsOf(c).leftContent, propsOf(c).rightContent].filter(Array.isArray) as BlogComponent[][];

const renumber = (list: BlogComponent[]) => list.map((c, order) => ({ ...c, order }));

/** Maps every nested list; returns null when nothing changed anywhere. */
const mapLists = (
    list: BlogComponent[],
    fn: (list: BlogComponent[]) => BlogComponent[] | null
): BlogComponent[] | null => {
    let changed = false;
    const next = list.map((c) => {
        if (!c || typeof c !== "object" || children(c).length === 0) return c;
        const p = propsOf(c);
        const patch: Props = {};
        for (const key of ["leftContent", "rightContent"]) {
            if (!Array.isArray(p[key])) continue;
            const inner = mapLists(p[key] as BlogComponent[], fn);
            if (inner) {
                patch[key] = inner;
                changed = true;
            }
        }
        return Object.keys(patch).length ? { ...c, props: { ...p, ...patch } } : c;
    });
    const own = fn(changed ? next : list);
    if (own) return own;
    return changed ? next : null;
};

/**
 * Single-recipe template: cover photo, categories, title, byline, recipe, share
 * buttons, comments. Returns null when already in that shape (or not a recipe
 * template), so repeated runs do nothing.
 */
export const upgradeRecipeEntryPage = (content: unknown): BlogComponent[] | null => {
    if (!Array.isArray(content)) return null;
    return mapLists(content as BlogComponent[], (list) => {
        if (!list.some((c) => c?.type === "recipe-details")) return null;
        if (list.some((c) => c?.type === "share-buttons")) return null;

        let rest = [...list];
        const metaIndex = rest.findIndex((c) => c.type === "post-meta");
        const out: Record<"image" | "categories" | "title" | "byline", BlogComponent[]> = {
            image: [], categories: [], title: [], byline: [],
        };
        const pull = (pred: (c: BlogComponent) => boolean) => {
            const found = rest.filter(pred);
            rest = rest.filter((c) => !pred(c));
            return found;
        };
        out.image = pull((c) => c.type === "image-block");
        out.title = pull((c) => c.type === "page-header");
        if (metaIndex >= 0) {
            const [meta] = pull((c) => c.type === "post-meta").slice(0, 1);
            const stale = { ...propsOf(meta) };
            delete stale.author;
            delete stale.category;
            delete stale.date;
            out.categories = [{ id: "meta-categories", type: "post-meta", order: 0, props: { ...stale, ...categoriesMetaProps() } }];
            out.byline = [{ ...meta, props: { ...stale, ...bylineMetaProps() } }];
        }
        const recipeAt = rest.findIndex((c) => c.type === "recipe-details");
        rest.splice(recipeAt + 1, 0, { id: "share", type: "share-buttons", order: 0, props: shareProps() });
        return renumber([...out.image, ...out.categories, ...out.title, ...out.byline, ...rest]);
    });
};

/**
 * Adds the like button right after the share buttons (or after the recipe when
 * there are none) in single-recipe templates. Null when nothing to do.
 */
export const upgradeRecipeLikeButton = (content: unknown): BlogComponent[] | null => {
    if (!Array.isArray(content)) return null;
    return mapLists(content as BlogComponent[], (list) => {
        if (!list.some((c) => c?.type === "recipe-details")) return null;
        if (list.some((c) => c?.type === "like-button")) return null;
        const anchor = list.findIndex((c) => c?.type === "share-buttons");
        const at = (anchor >= 0 ? anchor : list.findIndex((c) => c?.type === "recipe-details")) + 1;
        const next = [...list];
        next.splice(at, 0, { id: "like", type: "like-button", order: 0, props: likeProps() });
        return renumber(next);
    });
};

/** Archive/category template: category heading and "Written by" on cards. */
export const upgradeRecipeArchivePage = (content: unknown): BlogComponent[] | null => {
    if (!Array.isArray(content)) return null;
    let headerDone = false;
    const patch = (list: BlogComponent[]): BlogComponent[] | null => {
        let changed = false;
        const next = list.map((c) => {
            if (!c || typeof c !== "object") return c;
            const p = propsOf(c);
            if (c.type === "recipe-grid" && p.showByline === undefined) {
                changed = true;
                return { ...c, props: { ...p, showByline: true } };
            }
            if (c.type === "page-header" && !headerDone) {
                headerDone = true;
                if (p.fromCategory === undefined) {
                    changed = true;
                    return { ...c, props: { ...p, fromCategory: true } };
                }
            }
            return c;
        });
        return changed ? next : null;
    };
    return mapLists(content as BlogComponent[], patch);
};

/**
 * Brings stored recipe templates to the current standard shape. Idempotent.
 * Returns how many pages changed.
 */
export const migrateRecipeStandardPages = async (tx: DbOrTx): Promise<number> => {
    const collections = await tx.select().from(collectionsTable)
        .where(eq(collectionsTable.slug, RECIPE_COLLECTION.slug));
    const pages = await tx.select().from(pagesTable);
    const byId = new Map(pages.map((p) => [p.id, p]));
    let done = 0;
    const apply = async (id: string | null, upgrade: (c: unknown) => BlogComponent[] | null) => {
        const page = id ? byId.get(id) : undefined;
        if (!page) return;
        const content = upgrade(page.content);
        if (!content) return;
        await tx.update(pagesTable).set({ content: content as unknown as Component[] }).where(eq(pagesTable.id, page.id));
        done++;
    };
    for (const collection of collections) {
        await apply(collection.singleTemplatePageId, upgradeRecipeEntryPage);
        await apply(collection.archiveTemplatePageId, upgradeRecipeArchivePage);
    }
    return done;
};

/** Adds the like button to stored single-recipe templates. Idempotent; returns pages changed. */
export const migrateRecipeLikeButtons = async (tx: DbOrTx): Promise<number> => {
    const collections = await tx.select().from(collectionsTable)
        .where(eq(collectionsTable.slug, RECIPE_COLLECTION.slug));
    const ids = new Set(collections.map((c) => c.singleTemplatePageId).filter((id): id is string => !!id));
    const pages = (await tx.select().from(pagesTable)).filter((p) => ids.has(p.id));
    let done = 0;
    for (const page of pages) {
        const content = upgradeRecipeLikeButton(page.content);
        if (!content) continue;
        await tx.update(pagesTable).set({ content: content as unknown as Component[] }).where(eq(pagesTable.id, page.id));
        done++;
    }
    return done;
};
