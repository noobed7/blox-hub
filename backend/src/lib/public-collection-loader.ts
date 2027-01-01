import { cache } from "react";
import { collectionRepository } from "@/repository/collectionRepository";
import { entryRepository } from "@/repository/entryRepository";
import { categoryRepository } from "@/repository/categoryRepository";
import { pageRepository } from "@/repository/pageRepository";
import { ENTRY_STATUS } from "@/constants/entryStatus";
import { resolveHostClient } from "./public-page-loader";
import {
    getBinding,
    isQueryComponent,
    type DataContext,
    type DataCategoryView,
    type DataEntryView,
    type QueryResultView,
} from "@/render/schema";
import type { BlogComponent } from "@/render/types";

type CollectionRow = NonNullable<
    Awaited<ReturnType<typeof collectionRepository.getBySlug>>
>;
type CategoryRow = NonNullable<
    Awaited<ReturnType<typeof categoryRepository.getBySlug>>
>;
type EntryRow = Awaited<
    ReturnType<typeof entryRepository.listByCollection>
>["rows"][number];

// --- cached primitives (deduped within one request) ---

const loadCollections = cache(async (clientGuid: string): Promise<CollectionRow[]> => {
    return collectionRepository.list(clientGuid);
});

const loadCollectionBySlug = cache(
    async (clientGuid: string, slug: string): Promise<CollectionRow | undefined> => {
        const all = await loadCollections(clientGuid);
        return all.find((c) => c.slug === slug);
    }
);

/** First image-type field key for a collection, used to map entry images into
 *  card/list components (falls back to the conventional "image" key). */
const imageFieldOf = (collection: CollectionRow): string => {
    const fields =
        (collection.fields as { key: string; type: string }[] | null) ?? [];
    return fields.find((f) => f.type === "image")?.key ?? "image";
};

const entryUrl = (collection: CollectionRow, slug: string) =>
    `/${collection.basePath}/${slug}`;

const categoryUrl = (collection: CollectionRow, slug: string) =>
    `/${collection.basePath}/${collection.categoryBasePath}/${slug}`;

const toCategoryView = (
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

const toEntryView = (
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

// --- route resolution ---

export type PublicRoute =
    | { kind: "notfound" }
    | { kind: "page"; pageId: string }
    | {
          kind: "archive" | "category" | "entry";
          collection: CollectionRow;
          category?: CategoryRow;
          entry?: EntryRow;
          templatePageId: string | null;
          pageNum: number;
      };

/**
 * Resolves a set of URL segments against the tenant's static pages and
 * collections. Order: static page > archive base > category archive > entry.
 */
const safeDecode = (s: string): string => {
    try {
        return decodeURIComponent(s);
    } catch {
        return s;
    }
};

/** Candidate spellings of a URL segment: decoded first, then percent-encoded,
 *  so legacy slugs stored either as Unicode or as "%D0%..." keep resolving. */
const slugCandidates = (segment: string): string[] => {
    const decoded = safeDecode(segment);
    return [...new Set([decoded, encodeURIComponent(decoded), segment])];
};

const firstMatch = async <T>(
    segment: string,
    lookup: (slug: string) => Promise<T | undefined | null>
): Promise<T | undefined> => {
    for (const candidate of slugCandidates(segment)) {
        const hit = await lookup(candidate);
        if (hit) return hit;
    }
    return undefined;
};

export const resolvePublicRoute = cache(
    async (rawSegments: string[], pageNum: number): Promise<PublicRoute> => {
        const { clientGuid } = await resolveHostClient();
        if (!clientGuid) return { kind: "notfound" };

        const segments = rawSegments.map(safeDecode);

        // 1. Static published page by exact slug.
        const staticPage = await firstMatch(rawSegments.join("/"), (slug) =>
            pageRepository.getPublicBySlug(slug, clientGuid)
        );
        if (staticPage) {
            return { kind: "page", pageId: staticPage.id };
        }

        if (segments.length === 0) return { kind: "notfound" };

        // 2-4. Collection routes: first segment must match a collection base path.
        const collections = await loadCollections(clientGuid);
        const collection = collections.find((c) => c.basePath === segments[0]);
        if (!collection) return { kind: "notfound" };

        // /basePath  -> archive
        if (segments.length === 1) {
            return {
                kind: "archive",
                collection,
                templatePageId: collection.archiveTemplatePageId,
                pageNum,
            };
        }

        // /basePath/categoryBasePath/slug -> category archive
        if (
            segments.length === 3 &&
            collection.hasCategories &&
            segments[1] === collection.categoryBasePath
        ) {
            const category = await firstMatch(rawSegments[2], (slug) =>
                categoryRepository.getBySlug(slug, clientGuid, collection.id)
            );
            if (!category) return { kind: "notfound" };
            return {
                kind: "category",
                collection,
                category,
                templatePageId: collection.archiveTemplatePageId,
                pageNum,
            };
        }

        // /basePath/slug -> single entry
        if (segments.length === 2) {
            const entry = await firstMatch(rawSegments[1], (slug) =>
                entryRepository.getBySlug(collection.id, slug, clientGuid, ENTRY_STATUS.PUBLISHED)
            );
            if (!entry) return { kind: "notfound" };
            return {
                kind: "entry",
                collection,
                entry,
                templatePageId: collection.singleTemplatePageId,
                pageNum,
            };
        }

        return { kind: "notfound" };
    }
);

// --- data context (query prefetch) ---

const flatten = (components: BlogComponent[]): BlogComponent[] => {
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

type BuildBase = {
    collection?: CollectionRow;
    category?: CategoryRow;
    entry?: EntryRow;
    pageNum: number;
    /** When true, query components without an explicit binding resolve against
     *  the current collection (used for archive/category templates). */
    implicitQuery: boolean;
};

// Matches nothing, so an unknown category slug yields an empty list.
const NO_CATEGORY = "00000000-0000-0000-0000-000000000000";

const resolveCategoryId = async (slug: string, clientGuid: string, collectionId: string) => {
    const category =
        (await categoryRepository.getBySlug(slug, clientGuid, collectionId)) ??
        (await categoryRepository.getBySlug(slug, clientGuid, null));
    return category?.id ?? NO_CATEGORY;
};

const buildEntryCategories = async (
    clientGuid: string,
    collection: CollectionRow,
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

export const buildDataContext = async (
    components: BlogComponent[],
    base: BuildBase
): Promise<DataContext> => {
    const { clientGuid } = await resolveHostClient();
    const results: Record<string, QueryResultView> = {};

    const ctx: DataContext = {
        collection: base.collection
            ? {
                  slug: base.collection.slug,
                  name: base.collection.name,
                  namePlural: base.collection.namePlural,
                  basePath: base.collection.basePath,
                  categoryBasePath: base.collection.categoryBasePath,
                  imageField: imageFieldOf(base.collection),
              }
            : undefined,
        category: base.category ? toCategoryView(base.collection!, base.category) : undefined,
        entry: base.entry
            ? toEntryView(
                  base.collection!,
                  base.entry,
                  (
                      await buildEntryCategories(clientGuid!, base.collection!, [base.entry])
                  ).get(base.entry.id) ?? []
              )
            : undefined,
        page: base.pageNum,
        results,
    };

    if (!clientGuid) return ctx;

    const queryComponents = flatten(components).filter((c) =>
        isQueryComponent(c.type)
    );

    // A pagination control can be linked to a list/grid; that list must then
    // paginate (offset by page) so navigating pages reveals more items.
    const paginationTargets = new Set<string>();
    for (const component of queryComponents) {
        if (component.type !== "pagination") continue;
        const b = getBinding(component.props as Record<string, unknown>);
        const targetId = b?.mode === "query" ? b.query?.target : undefined;
        if (targetId) paginationTargets.add(targetId);
    }

    // First pass: resolve list/grid/category components (skip pagination).
    for (const component of queryComponents) {
        if (component.type === "pagination") continue;
        const binding = getBinding(component.props as Record<string, unknown>);
        const isExplicit = binding?.mode === "query";
        if (!isExplicit && !base.implicitQuery) continue;

        const q = (isExplicit ? binding?.query : undefined) ?? {};

        const targetCollection = q.collection
            ? await loadCollectionBySlug(clientGuid, q.collection)
            : base.collection;
        if (!targetCollection) continue;

        const limit = q.limit && q.limit > 0 ? Math.min(q.limit, 100) : 12;
        const type = component.type;

        // Category components: list the collection's categories.
        if (type === "category-cards" || type === "category-tags") {
            const cats = await categoryRepository.list(clientGuid, targetCollection.id);
            results[component.id] = {
                entries: [],
                categories: cats.map((c) => toCategoryView(targetCollection, c)),
                page: 1,
                totalPages: 1,
                total: cats.length,
                basePath: targetCollection.basePath,
                categoryBasePath: targetCollection.categoryBasePath,
            };
            continue;
        }

        // Resolve category filter.
        let categoryId: string | undefined;
        const catFilter = q.category;
        if (catFilter === "current") {
            categoryId = base.category?.id;
        } else if (typeof catFilter === "string" && catFilter) {
            categoryId = await resolveCategoryId(catFilter, clientGuid, targetCollection.id);
        }

        const paginate =
            Boolean(q.paginate) || paginationTargets.has(component.id);
        const offset = paginate ? (base.pageNum - 1) * limit : 0;

        const { rows, total } = await entryRepository.listByCollection(
            clientGuid,
            targetCollection.id,
            {
                status: ENTRY_STATUS.PUBLISHED,
                categoryId,
                limit,
                offset,
                orderBy: q.orderBy ?? "publishedOn",
                order: q.order ?? "desc",
            }
        );

        const catMap = await buildEntryCategories(clientGuid, targetCollection, rows);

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

    // Second pass: pagination controls. Prefer mirroring a linked list's
    // totals; otherwise fall back to the pagination's own query.
    for (const component of queryComponents) {
        if (component.type !== "pagination") continue;
        const binding = getBinding(component.props as Record<string, unknown>);
        const isExplicit = binding?.mode === "query";
        if (!isExplicit && !base.implicitQuery) continue;

        const q = (isExplicit ? binding?.query : undefined) ?? {};

        // Linked to another component -> reuse its computed totals.
        if (q.target && results[q.target]) {
            const tgt = results[q.target];
            results[component.id] = {
                entries: [],
                categories: [],
                page: base.pageNum,
                totalPages: tgt.totalPages,
                total: tgt.total,
                basePath: tgt.basePath,
                categoryBasePath: tgt.categoryBasePath,
            };
            continue;
        }

        // Fallback: compute page count from the pagination's own collection.
        const targetCollection = q.collection
            ? await loadCollectionBySlug(clientGuid, q.collection)
            : base.collection;
        if (!targetCollection) continue;

        const limit = q.limit && q.limit > 0 ? Math.min(q.limit, 100) : 12;
        let categoryId: string | undefined;
        const catFilter = q.category;
        if (catFilter === "current") {
            categoryId = base.category?.id;
        } else if (typeof catFilter === "string" && catFilter) {
            categoryId = await resolveCategoryId(catFilter, clientGuid, targetCollection.id);
        }

        const { total } = await entryRepository.listByCollection(
            clientGuid,
            targetCollection.id,
            {
                status: ENTRY_STATUS.PUBLISHED,
                categoryId,
                limit,
                offset: 0,
                orderBy: q.orderBy ?? "publishedOn",
                order: q.order ?? "desc",
            }
        );

        results[component.id] = {
            entries: [],
            categories: [],
            page: base.pageNum,
            totalPages: Math.max(1, Math.ceil(total / limit)),
            total,
            basePath: targetCollection.basePath,
            categoryBasePath: targetCollection.categoryBasePath,
        };
    }

    return ctx;
};

export const loadTemplatePage = cache(async (pageId: string | null) => {
    if (!pageId) return null;
    const { clientGuid } = await resolveHostClient();
    if (!clientGuid) return null;
    // Template pages are explicitly assigned by the tenant, so render whichever
    // version exists (prefer the published copy when both draft/published exist).
    const page = await pageRepository.getById(pageId, clientGuid);
    return page ?? null;
});
