import { ENTRY_STATUS } from "@/constants/entryStatus";
import { categoryRepository } from "@/repository/categoryRepository";
import { collectionRepository } from "@/repository/collectionRepository";
import { entryRepository } from "@/repository/entryRepository";
import { pageRepository } from "@/repository/pageRepository";

/**
 * Tenant-scoped reads for sitemap.xml and the RSS feed. Every query takes the
 * clientGuid resolved from the request host, so one tenant never sees another's
 * URLs or entries.
 */

export type SitemapEntry = { path: string; lastmod?: Date | null };

export type FeedEntry = {
    path: string;
    title: string;
    excerpt: string | null;
    publishedOn: Date | null;
    image: string | null;
};

const PAGE_SIZE = 500;

/** Every published entry, paginated so large tenants are not truncated. */
const allPublishedEntries = async (clientGuid: string, collectionId: string) => {
    const rows: Awaited<ReturnType<typeof entryRepository.listByCollection>>["rows"] = [];
    for (let offset = 0; ; offset += PAGE_SIZE) {
        const page = await entryRepository.listByCollection(clientGuid, collectionId, {
            status: ENTRY_STATUS.PUBLISHED,
            limit: PAGE_SIZE,
            offset,
            orderBy: "publishedOn",
            order: "desc",
        });
        rows.push(...page.rows);
        if (page.rows.length < PAGE_SIZE) break;
    }
    return rows;
};

/** Paths (no origin) for archives, categories, entries and static pages. */
export const listSitemapEntries = async (
    clientGuid: string,
    homeSlug: string
): Promise<SitemapEntry[]> => {
    const out: SitemapEntry[] = [];
    const collections = await collectionRepository.list(clientGuid);

    for (const collection of collections) {
        out.push({ path: `/${collection.basePath}` });

        if (collection.hasCategories) {
            const categories = await categoryRepository.list(clientGuid, collection.id);
            for (const category of categories) {
                out.push({ path: `/${collection.basePath}/${collection.categoryBasePath}/${category.slug}` });
            }
        }

        const entries = await allPublishedEntries(clientGuid, collection.id);
        for (const entry of entries) {
            out.push({
                path: `/${collection.basePath}/${entry.slug}`,
                lastmod: entry.editedOn ?? entry.publishedOn,
            });
        }
    }

    const pages = await pageRepository.listPublic(clientGuid);
    for (const page of pages) {
        if (page.slug === homeSlug) continue;
        out.push({ path: `/${page.slug}`, lastmod: page.publishedOn ?? null });
    }

    return out;
};

/** Most recent published entries across the tenant's collections, newest first. */
export const listRecentFeedEntries = async (
    clientGuid: string,
    limit: number
): Promise<FeedEntry[]> => {
    const collections = await collectionRepository.list(clientGuid);
    const batches = await Promise.all(
        collections.map(async (collection) => {
            const { rows } = await entryRepository.listByCollection(clientGuid, collection.id, {
                status: ENTRY_STATUS.PUBLISHED,
                limit,
                offset: 0,
                orderBy: "publishedOn",
                order: "desc",
            });
            return rows.map((row) => {
                const data = (row.data as Record<string, unknown>) ?? {};
                const image = [data.image, data.picture].find(
                    (v): v is string => typeof v === "string" && v.length > 0
                );
                return {
                    path: `/${collection.basePath}/${row.slug}`,
                    title: row.title,
                    excerpt: row.excerpt,
                    publishedOn: row.publishedOn,
                    image: image ?? null,
                };
            });
        })
    );

    return batches
        .flat()
        .sort((a, b) => (b.publishedOn?.getTime() ?? 0) - (a.publishedOn?.getTime() ?? 0))
        .slice(0, limit);
};
