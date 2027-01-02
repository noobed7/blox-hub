import { collectionRepository } from "@/repository/collectionRepository";
import { entryRepository } from "@/repository/entryRepository";
import { categoryRepository } from "@/repository/categoryRepository";
import { ENTRY_STATUS } from "@/constants/entryStatus";
import {
    getBinding,
    isQueryComponent,
    type BindingQuery,
    type DataCategoryView,
    type DataEntryView,
    type QueryResultView,
} from "@/render/schema";
import type { BlogComponent } from "@/render/types";

/**
 * Query resolution for list/grid/category/pagination blocks. Kept free of
 * request-scoped helpers (headers, React cache) so it can be unit tested against
 * an in-memory database.
 */

export type CollectionRow = NonNullable<
    Awaited<ReturnType<typeof collectionRepository.getBySlug>>
>;
export type CategoryRow = NonNullable<
    Awaited<ReturnType<typeof categoryRepository.getBySlug>>
>;
export type EntryRow = Awaited<
    ReturnType<typeof entryRepository.listByCollection>
>["rows"][number];

/** Default number of items a list/grid shows when no limit is set. */
export const DEFAULT_LIMIT = 12;
/** Hard cap on items per block. */
export const MAX_LIMIT = 100;

/** First image-type field key for a collection, used to map entry images into
 *  card/list components (falls back to the conventional "image" key). */
export const imageFieldOf = (collection: CollectionRow): string => {
    const fields =
        (collection.fields as { key: string; type: string }[] | null) ?? [];
    return fields.find((f) => f.type === "image")?.key ?? "image";
};

const entryUrl = (collection: CollectionRow, slug: string) =>
    `/${collection.basePath}/${slug}`;

const categoryUrl = (collection: CollectionRow, slug: string) =>
    `/${collection.basePath}/${collection.categoryBasePath}/${slug}`;

export const toCategoryView = (
    collection: CollectionRow,
    row: CategoryRow
): DataCategoryView => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    image: row.image,
    url: categoryUrl(collection, row.slug),
});

export const toEntryView = (
    collection: CollectionRow,
    row: EntryRow,
    categories: { id: string; slug: string; name: string }[]
): DataEntryView => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    data: (row.data as Record<string, unknown>) ?? {},
    categories,
    publishedOn: row.publishedOn ? row.publishedOn.toISOString() : null,
    url: entryUrl(collection, row.slug),
});

export const flatten = (components: BlogComponent[]): BlogComponent[] => {
    const out: BlogComponent[] = [];
    for (const c of components) {
        out.push(c);
        const props = c.props as Record<string, unknown>;
        const left = props?.leftContent as BlogComponent[] | undefined;
        const right = props?.rightContent as BlogComponent[] | undefined;
        if (Array.isArray(left)) out.push(...flatten(left));
        if (Array.isArray(right)) out.push(...flatten(right));
    }
    return out;
};

// Matches nothing, so an unknown category slug yields an empty list.
const NO_CATEGORY = "00000000-0000-0000-0000-000000000000";

const resolveCategoryId = async (slug: string, clientGuid: string, collectionId: string) => {
    const category = await categoryRepository.getUsableBySlug(slug, clientGuid, collectionId);
    return category?.id ?? NO_CATEGORY;
};

/** Links from a category page to its parent and to its subcategories in this collection. */
export const resolveCategoryLinks = async (
    clientGuid: string,
    collection: CollectionRow,
    category: CategoryRow
) => {
    const link = (c: CategoryRow) => ({ name: c.name, url: categoryUrl(collection, c.slug) });
    const parent = category.parentId
        ? await categoryRepository.getById(category.parentId, clientGuid)
        : undefined;
    const children = await categoryRepository.listChildren(category.id, clientGuid);
    return {
        parent: parent && link(parent),
        subcategories: children
            .filter((c) => !c.collectionId || c.collectionId === collection.id)
            .map(link),
    };
};

export const buildEntryCategories = async (
    clientGuid: string,
    entries: EntryRow[]
): Promise<Map<string, { id: string; slug: string; name: string }[]>> => {
    const map = await entryRepository.getCategoryIdsForEntries(entries.map((e) => e.id));
    // All tenant categories, so global ones attached to an entry still show.
    const allCats = await categoryRepository.list(clientGuid);
    const byId = new Map(allCats.map((c) => [c.id, c]));
    const result = new Map<string, { id: string; slug: string; name: string }[]>();
    for (const entry of entries) {
        const ids = map.get(entry.id) ?? [];
        result.set(
            entry.id,
            ids
                .map((id) => byId.get(id))
                .filter((c): c is CategoryRow => Boolean(c))
                .map((c) => ({ id: c.id, slug: c.slug, name: c.name }))
        );
    }
    return result;
};

export interface QueryBase {
    collection?: CollectionRow;
    category?: CategoryRow;
    pageNum: number;
    /** When true, query blocks without an explicit binding resolve against the
     *  current collection (archive/category templates). */
    implicitQuery: boolean;
}

/** Page types a pagination control can drive. */
const PAGEABLE = new Set(["recipe-grid", "recipe-list"]);

/** How many items a block asks for. `popular-recipes` uses its own "max items". */
export const limitFor = (
    component: BlogComponent,
    q: BindingQuery
): number => {
    const props = component.props as Record<string, unknown>;
    let raw = q.limit;
    if (component.type === "popular-recipes") {
        raw = typeof props.maxItems === "number" ? props.maxItems : (raw ?? 5);
    }
    if (!raw || raw <= 0) return DEFAULT_LIMIT;
    return Math.min(Math.floor(raw), MAX_LIMIT);
};

/**
 * Resolves every query block on a page. Blocks with no collection of their own
 * use the page's collection (archive/category/entry pages), or the tenant's
 * first collection on static pages such as the home page.
 */
export const resolveQueryResults = async (
    clientGuid: string,
    components: BlogComponent[],
    base: QueryBase,
    collections: CollectionRow[]
): Promise<Record<string, QueryResultView>> => {
    const results: Record<string, QueryResultView> = {};
    const queryComponents = flatten(components).filter((c) => isQueryComponent(c.type));
    const bySlug = (slug: string) => collections.find((c) => c.slug === slug);
    const fallbackCollection = base.collection ?? collections[0];

    const bindingOf = (c: BlogComponent) => getBinding(c.props as Record<string, unknown>);

    // A pagination control pages a list: the one it names, else the first
    // list/grid on the page. That list must then paginate (offset by page).
    const paginationTarget = new Map<string, string | undefined>();
    const paginationTargets = new Set<string>();
    // "static" (typed by the owner) and "field" (the current entry) blocks are
    // never filled by a query.
    const isStatic = (c: BlogComponent) => ["static", "field"].includes(bindingOf(c)?.mode ?? "");
    const firstPageable = queryComponents.find((c) => PAGEABLE.has(c.type) && !isStatic(c));
    for (const component of queryComponents) {
        if (component.type !== "pagination") continue;
        const b = bindingOf(component);
        if (isStatic(component) || (b?.mode !== "query" && !base.implicitQuery)) continue;
        const named = b?.mode === "query" ? b.query?.target : undefined;
        const target =
            named && queryComponents.some((c) => c.id === named) ? named : firstPageable?.id;
        paginationTarget.set(component.id, target);
        if (target) paginationTargets.add(target);
    }

    const categoryFilter = async (
        q: BindingQuery,
        collection: CollectionRow,
        component: BlogComponent
    ) => {
        if (q.category === "current") return base.category?.id;
        // On a category URL, lists of that collection filter by the current
        // category unless they name another one. "Popular" lists are site-wide.
        if (
            (q.category === undefined || q.category === null || q.category === "") &&
            base.category &&
            component.type !== "popular-recipes" &&
            (!base.category.collectionId || base.category.collectionId === collection.id)
        ) {
            return base.category.id;
        }
        if (typeof q.category === "string" && q.category) {
            return resolveCategoryId(q.category, clientGuid, collection.id);
        }
        return undefined;
    };

    // First pass: lists, grids and category blocks.
    for (const component of queryComponents) {
        if (component.type === "pagination") continue;
        const binding = bindingOf(component);
        const isExplicit = binding?.mode === "query";
        if (isStatic(component) || (!isExplicit && !base.implicitQuery)) continue;

        const q = (isExplicit ? binding?.query : undefined) ?? {};
        const targetCollection = q.collection ? bySlug(q.collection) : fallbackCollection;
        if (!targetCollection) continue;

        const limit = limitFor(component, q);

        if (component.type === "category-cards" || component.type === "category-tags") {
            const all = await categoryRepository.list(clientGuid, targetCollection.id);
            const cats = q.includeSubcategories ? all : all.filter((c) => !c.parentId);
            // Categories: the limit is applied only when the owner set one.
            const shown = q.limit && q.limit > 0 ? cats.slice(0, limit) : cats;
            results[component.id] = {
                entries: [],
                categories: shown.map((c) => toCategoryView(targetCollection, c)),
                page: 1,
                totalPages: 1,
                total: cats.length,
                basePath: targetCollection.basePath,
                categoryBasePath: targetCollection.categoryBasePath,
            };
            continue;
        }

        const paginate = Boolean(q.paginate) || paginationTargets.has(component.id);
        const offset = paginate ? Math.max(0, (base.pageNum - 1) * limit) : 0;

        const { rows, total } = await entryRepository.listByCollection(
            clientGuid,
            targetCollection.id,
            {
                status: ENTRY_STATUS.PUBLISHED,
                categoryId: await categoryFilter(q, targetCollection, component),
                limit,
                offset,
                orderBy: q.orderBy ?? "publishedOn",
                order: q.order ?? "desc",
            }
        );

        const catMap = await buildEntryCategories(clientGuid, rows);

        results[component.id] = {
            entries: rows.map((r) => toEntryView(targetCollection, r, catMap.get(r.id) ?? [])),
            categories: [],
            page: base.pageNum,
            totalPages: Math.max(1, Math.ceil(total / limit)),
            total,
            basePath: targetCollection.basePath,
            categoryBasePath: targetCollection.categoryBasePath,
            imageField: imageFieldOf(targetCollection),
        };
    }

    // Second pass: pagination controls mirror the totals of the list they page.
    for (const component of queryComponents) {
        if (component.type !== "pagination") continue;
        const binding = bindingOf(component);
        const isExplicit = binding?.mode === "query";
        if (isStatic(component) || (!isExplicit && !base.implicitQuery)) continue;

        const target = paginationTarget.get(component.id);
        const tgt = target ? results[target] : undefined;
        if (tgt) {
            results[component.id] = {
                entries: [],
                categories: [],
                page: base.pageNum,
                totalPages: tgt.totalPages,
                total: tgt.total,
                basePath: tgt.basePath,
                categoryBasePath: tgt.categoryBasePath,
            };
        }
    }

    return results;
};
