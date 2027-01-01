import { eq } from "drizzle-orm";
import { collectionsTable, pagesTable, settingsTable } from "@/db/index";
import type { DbOrTx } from "@/db";
import type { BlogComponent } from "@/render/types";
import type { Component } from "@/types/page";
import { ABOUT_SLUG, CONTACT_PAGE_SLUGS, HOME_SLUG, RECIPE_COLLECTION } from "@/lib/recipe-blog-layouts";

/**
 * Brings a tenant's stored pages in line with the real blog (healthywithdeni.com)
 * at phone width. Touches only the properties named below; content is never replaced.
 * Idempotent: a second run changes nothing.
 */

export const PARITY_THEME = "heritage";
export const PARITY_SITE_TITLE = "Healthy with Deni";
export const PARITY_AUTHOR_NAME = "healthywithdeni";

type Props = Record<string, unknown>;
const propsOf = (c: BlogComponent): Props => (c.props ?? {}) as Props;
const SIDES = ["leftContent", "rightContent"] as const;

const POSTS = new Set(["recipe-list", "recipe-grid", "blog-list", "pagination"]);
const SIDEBAR = new Set(["popular-recipes", "author-bio"]);

/** Sets props on every block (nested columns included) through `patch`; null when nothing changed. */
const mapBlocks = (
    list: BlogComponent[],
    patch: (c: BlogComponent) => Props | null
): BlogComponent[] | null => {
    let changed = false;
    const next = list.map((c) => {
        if (!c || typeof c !== "object") return c;
        let props = propsOf(c);
        let block = c;
        for (const side of SIDES) {
            if (!Array.isArray(props[side])) continue;
            const inner = mapBlocks(props[side] as BlogComponent[], patch);
            if (inner) {
                props = { ...props, [side]: inner };
                block = { ...block, props };
                changed = true;
            }
        }
        const own = patch(block);
        if (own) {
            changed = true;
            return { ...block, props: { ...propsOf(block), ...own } };
        }
        return block;
    });
    return changed ? next : null;
};

/** Props that differ from the wanted values, or null. */
const diff = (c: BlogComponent, want: Props): Props | null => {
    const p = propsOf(c);
    const out: Props = {};
    for (const [k, v] of Object.entries(want)) if (p[k] !== v) out[k] = v;
    return Object.keys(out).length ? out : null;
};

const HOME_PATCHES: Record<string, Props> = {
    "category-cards": { columns: 1 },
    pagination: { maxVisiblePages: 3 },
    "recipe-list": { imagePosition: "top", showDate: false },
    "author-bio": { imageShape: "square" },
};

/** The two stock colours of the old home template; any other colour is the owner's choice. */
const STOCK_COLOURS: Record<string, string> = { newsletter: "#1a1a1a", "author-bio": "#fff5f5" };

const homePatch = (c: BlogComponent): Props | null => {
    const want: Props = { ...(HOME_PATCHES[c.type] ?? {}) };
    const stock = STOCK_COLOURS[c.type];
    if (stock && propsOf(c).backgroundColor === stock) {
        want.backgroundColor = c.type === "newsletter" ? "" : "#ffffff";
    }
    return Object.keys(want).length ? diff(c, want) : null;
};

const isPostsList = (list: BlogComponent[]) => list.some((c) => c && POSTS.has(c.type));

/** Sidebar blocks placed before the posts in one list move right after the last posts block. */
const reorderList = (list: BlogComponent[]): BlogComponent[] | null => {
    const lastPost = list.reduce((at, c, i) => (c && POSTS.has(c.type) ? i : at), -1);
    if (lastPost < 0) return null;
    const early = list.filter((c, i) => i < lastPost && c && SIDEBAR.has(c.type));
    if (early.length === 0) return null;
    const moved = new Set(early);
    const out: BlogComponent[] = [];
    list.forEach((c, i) => {
        if (!moved.has(c)) out.push(c);
        if (i === lastPost) out.push(...early);
    });
    return out.map((c, order) => ({ ...c, order }));
};

/** Recurses; in a two-column layout fixes the phone order (posts first) by toggling reverseOnMobile. */
const placeSidebar = (list: BlogComponent[]): BlogComponent[] | null => {
    let changed = false;
    const next = list.map((c) => {
        if (!c || typeof c !== "object") return c;
        let block = c;
        let props = propsOf(c);
        for (const side of SIDES) {
            if (!Array.isArray(props[side])) continue;
            const inner = placeSidebar(props[side] as BlogComponent[]);
            if (inner) {
                props = { ...props, [side]: inner };
                block = { ...block, props };
                changed = true;
            }
        }
        if (block.type === "two-column-layout") {
            const left = (props.leftContent as BlogComponent[] | undefined) ?? [];
            const right = (props.rightContent as BlogComponent[] | undefined) ?? [];
            const sidebarIn = (l: BlogComponent[]) => l.some((x) => x && SIDEBAR.has(x.type));
            const reversed = props.reverseOnMobile === true;
            const firstOnPhone = reversed ? right : left;
            const secondOnPhone = reversed ? left : right;
            if (sidebarIn(firstOnPhone) && isPostsList(secondOnPhone) && !isPostsList(firstOnPhone)) {
                block = { ...block, props: { ...props, reverseOnMobile: !reversed } };
                changed = true;
            }
        }
        return block;
    });
    const own = reorderList(changed ? next : list);
    if (own) return own;
    return changed ? next : null;
};

/** Home page content. Null when already in shape. */
export const upgradeHomePage = (content: unknown): BlogComponent[] | null => {
    if (!Array.isArray(content)) return null;
    let list = content as BlogComponent[];
    let changed = false;
    const patched = mapBlocks(list, homePatch);
    if (patched) { list = patched; changed = true; }
    const placed = placeSidebar(list);
    if (placed) { list = placed; changed = true; }
    return changed ? list : null;
};

/** Contact forms show no subject field, as on the real blog. Null when nothing to change. */
export const upgradeContactForms = (content: unknown): BlogComponent[] | null => {
    if (!Array.isArray(content)) return null;
    return mapBlocks(content as BlogComponent[], (c) =>
        c.type === "contact-form" ? diff(c, { showSubject: false }) : null);
};

const unset = (v: string | null | undefined, ...defaults: string[]) =>
    !v || !v.trim() || defaults.includes(v.trim());

export type ParityResult = { pages: number; settings: number };

export const migrateRealBlogParity = async (tx: DbOrTx): Promise<ParityResult> => {
    const collections = await tx.select().from(collectionsTable)
        .where(eq(collectionsTable.slug, RECIPE_COLLECTION.slug));
    const result: ParityResult = { pages: 0, settings: 0 };
    const tenants = [...new Set(collections.map((c) => c.clientGuid))];

    for (const tenant of tenants) {
        const [setting] = await tx.select().from(settingsTable).where(eq(settingsTable.clientGuid, tenant));
        const homeSlug = setting?.homeSlug?.trim() || HOME_SLUG;
        const staticSlugs = [ABOUT_SLUG, ...CONTACT_PAGE_SLUGS];
        const templateIds = collections
            .filter((c) => c.clientGuid === tenant)
            .flatMap((c) => [c.singleTemplatePageId, c.archiveTemplatePageId])
            .filter((id): id is string => !!id);
        const pages = (await tx.select().from(pagesTable).where(eq(pagesTable.clientGuid, tenant)))
            .filter((p) => p.slug === homeSlug || staticSlugs.includes(p.slug) || templateIds.includes(p.id));

        for (const page of pages) {
            let content: BlogComponent[] | null = Array.isArray(page.content) ? (page.content as unknown as BlogComponent[]) : null;
            let changed = false;
            const run = (fn: (c: unknown) => BlogComponent[] | null) => {
                const next = fn(content);
                if (next) { content = next; changed = true; }
            };
            if (page.slug === homeSlug) run(upgradeHomePage);
            run(upgradeContactForms);
            const set: Partial<typeof pagesTable.$inferInsert> = {};
            if (changed) set.content = content as unknown as Component[];
            if (page.theme !== PARITY_THEME) set.theme = PARITY_THEME;
            if (Object.keys(set).length === 0) continue;
            await tx.update(pagesTable).set(set).where(eq(pagesTable.id, page.id));
            result.pages++;
        }

        if (setting) {
            const set: Partial<typeof settingsTable.$inferInsert> = {};
            if (unset(setting.siteTitle, "My Blog")) set.siteTitle = PARITY_SITE_TITLE;
            if (unset(setting.authorName, "My Blog")) set.authorName = PARITY_AUTHOR_NAME;
            if (Object.keys(set).length) {
                await tx.update(settingsTable).set(set).where(eq(settingsTable.id, setting.id));
                result.settings++;
            }
        }
    }
    return result;
};
