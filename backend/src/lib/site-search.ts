import { entryRepository } from "@/repository/entryRepository";

export const SEARCH_PAGE_SIZE = 10;
export const SEARCH_MIN_LENGTH = 2;
export const SEARCH_MAX_LENGTH = 100;

export interface SearchHit {
    title: string;
    excerpt: string | null;
    url: string;
    image: string | null;
    author: string | null;
    publishedOn: Date | null;
}

export const cleanSearchTerm = (raw: unknown): string => {
    const value = Array.isArray(raw) ? raw[0] : raw;
    return typeof value === "string" ? value.trim().slice(0, SEARCH_MAX_LENGTH) : "";
};

export const parseSearchPage = (raw: unknown): number => {
    const value = Array.isArray(raw) ? raw[0] : raw;
    const n = Number(value);
    return Number.isInteger(n) && n >= 1 && n <= 10000 ? n : 1;
};

const text = (value: unknown): string | null =>
    typeof value === "string" && value.trim() ? value.trim() : null;

/** Published entries of one tenant matching a term (case-insensitive, Cyrillic too), one page. */
export const searchSite = async (
    clientGuid: string,
    term: string,
    page: number
): Promise<{ hits: SearchHit[]; total: number; pages: number }> => {
    if ([...term].length < SEARCH_MIN_LENGTH) return { hits: [], total: 0, pages: 0 };
    const { rows, total } = await entryRepository.searchPublishedPage(
        clientGuid,
        term,
        SEARCH_PAGE_SIZE,
        (page - 1) * SEARCH_PAGE_SIZE
    );
    return {
        hits: rows.map((r) => {
            const data = (r.data ?? {}) as Record<string, unknown>;
            return {
                title: r.title,
                excerpt: r.excerpt,
                url: `/${r.basePath}/${r.slug}`,
                image: text(data.image) ?? text(data.picture),
                author: text(data.author),
                publishedOn: r.publishedOn,
            };
        }),
        total,
        pages: Math.ceil(total / SEARCH_PAGE_SIZE),
    };
};

/** Link to a results page; page 1 carries no page parameter. */
export const searchHref = (term: string, page = 1): string => {
    const qs = new URLSearchParams({ q: term });
    if (page > 1) qs.set("page", String(page));
    return `/search?${qs.toString()}`;
};
