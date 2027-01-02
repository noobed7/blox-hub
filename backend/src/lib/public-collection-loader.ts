import { cache } from "react";
import { collectionRepository } from "@/repository/collectionRepository";
import { entryRepository } from "@/repository/entryRepository";
import { categoryRepository } from "@/repository/categoryRepository";
import { pageRepository } from "@/repository/pageRepository";
import { findTemplateVersion } from "./template-pages";
import { sharedBlockService } from "@/services/sharedBlockService";
import { ENTRY_STATUS } from "@/constants/entryStatus";
import { resolveHostClient } from "./public-page-loader";
import { type DataContext, type QueryResultView } from "@/render/schema";
import {
    buildEntryCategories,
    imageFieldOf,
    resolveQueryResults,
    toCategoryView,
    toEntryView,
    type CategoryRow,
    type CollectionRow,
    type EntryRow,
} from "./public-query-results";
import type { BlogComponent } from "@/render/types";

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
        // Collection templates are not pages of their own.
        if (staticPage && !(await pageRepository.templateSlugs(clientGuid)).has(staticPage.slug)) {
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
                categoryRepository.getUsableBySlug(slug, clientGuid, collection.id)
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

type BuildBase = {
    collection?: CollectionRow;
    category?: CategoryRow;
    entry?: EntryRow;
    pageNum: number;
    /** When true, query components without an explicit binding resolve against
     *  the current collection (used for archive/category templates). */
    implicitQuery: boolean;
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
                      await buildEntryCategories(clientGuid!, [base.entry])
                  ).get(base.entry.id) ?? []
              )
            : undefined,
        page: base.pageNum,
        results,
    };

    if (!clientGuid) return ctx;

    const collections = await loadCollections(clientGuid);
    Object.assign(
        results,
        await resolveQueryResults(clientGuid, components, base, collections)
    );

    return ctx;
};

const withSharedBlocks = async <T extends { content: unknown }>(
    page: T | null | undefined, clientGuid: string, pending = false
) =>
    page
        ? { ...page, content: await sharedBlockService.resolveContent(page.content as never, clientGuid, undefined, pending) }
        : null;

/** A page by id, for static pages (the route already resolved the published row). */
export const loadPageById = cache(async (pageId: string) => {
    const { clientGuid } = await resolveHostClient();
    if (!clientGuid) return null;
    return withSharedBlocks(await pageRepository.getById(pageId, clientGuid), clientGuid);
});

/** An assigned collection template: published for visitors; previews get the draft and unpublished changes. */
export const loadTemplatePage = cache(async (pageId: string | null, preview: boolean = false) => {
    if (!pageId) return null;
    const { clientGuid } = await resolveHostClient();
    if (!clientGuid) return null;
    return withSharedBlocks(await findTemplateVersion(pageId, clientGuid, preview), clientGuid, preview);
});
