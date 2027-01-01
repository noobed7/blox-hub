import { ENTRY_STATUS } from "@/constants/entryStatus";
import { categoryRepository } from "@/repository/categoryRepository";
import { collectionRepository } from "@/repository/collectionRepository";
import { entryRepository } from "@/repository/entryRepository";
import { pageRepository } from "@/repository/pageRepository";
import { CONTACT_PAGE_SLUGS, RECIPE_COLLECTION } from "@/lib/recipe-blog-layouts";
import { slugify } from "@/utils/helpers";

/**
 * Resolves URLs of the previous WordPress site (healthywithdeni.com) to their
 * new equivalents. Matching is by slug only, within the requesting tenant:
 *
 *   /YYYY/MM/<slug>/                -> /<collection>/<slug>          (recipes)
 *   /category/<slug>/               -> /<collection>/<cat>/<slug>    (categories)
 *   /category/<slug>/page/<n>/      -> same, with ?page=<n>
 *   /page/<n>/                      -> /?page=<n>                    (home list)
 *   /feed/                          -> /feed.xml
 *   /contacts/ (and /contact/)      -> the published contact page, if its slug differs
 *   /drinks/                        -> the drinks category, else the recipe archive
 *   /author/<name>/, /YYYY/, /YYYY/MM/ -> the recipe archive
 *   /tag/<tag>/                     -> /search?q=<tag>
 *   /search/<term>/, /?s=<term>     -> /search?q=<term>
 *
 * Returned targets are always built from tenant data and local paths, so the
 * result can never point off-site.
 */

// Transliteration used by scripts/import-healthywithdeni.mjs when it created
// slugs. Kept separate from helpers.slugify because the two differ for a few
// letters (word-final "ия") and punctuation; both spellings are tried.
const IMPORT_BG_MAP: Record<string, string> = {
    а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ж: "zh", з: "z", и: "i",
    й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s",
    т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sht",
    ъ: "a", ь: "y", ю: "yu", я: "ya",
};

const importSlugify = (input: string): string =>
    input
        .toLowerCase()
        .split("")
        .map((ch) => (IMPORT_BG_MAP[ch] !== undefined ? IMPORT_BG_MAP[ch] : ch))
        .join("")
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 200);

const safeDecode = (value: string): string => {
    try {
        return decodeURIComponent(value);
    } catch {
        return value;
    }
};

const MAX_PAGE = 10000;

const parsePage = (value: string): number | null => {
    if (!/^\d+$/.test(value)) return null;
    const n = Number(value);
    return n >= 1 && n <= MAX_PAGE ? n : null;
};

/** Candidate new-slugs for one legacy URL segment, most likely first. */
const slugCandidates = (segment: string): string[] => {
    const decoded = safeDecode(segment).trim();
    return [...new Set([slugify(decoded), importSlugify(decoded), decoded.toLowerCase()])].filter(
        Boolean
    );
};

/** Only same-site paths are allowed as redirect targets. */
const isSafeLocalPath = (path: string): boolean =>
    path.startsWith("/") && !path.startsWith("//") && !/[\\\s]/.test(path);

const withPage = (path: string, page: number): string =>
    page > 1 ? `${path}?page=${page}` : path;

const findEntryTarget = async (clientGuid: string, segment: string): Promise<string | null> => {
    const collections = await collectionRepository.list(clientGuid);
    for (const candidate of slugCandidates(segment)) {
        for (const collection of collections) {
            const entry = await entryRepository.getBySlug(
                collection.id,
                candidate,
                clientGuid,
                ENTRY_STATUS.PUBLISHED
            );
            if (entry) return `/${collection.basePath}/${entry.slug}`;
        }
    }
    return null;
};

const findCategoryTarget = async (
    clientGuid: string,
    segment: string,
    page: number
): Promise<string | null> => {
    const collections = await collectionRepository.list(clientGuid);
    for (const candidate of slugCandidates(segment)) {
        for (const collection of collections) {
            if (!collection.hasCategories) continue;
            const category = await categoryRepository.getBySlug(
                candidate,
                clientGuid,
                collection.id
            );
            if (category) {
                const path = `/${collection.basePath}/${collection.categoryBasePath}/${category.slug}`;
                return withPage(path, page);
            }
        }
    }
    return null;
};

/**
 * A recipe blog that has never had a contact page gets a built-in one, so the
 * old /contacts/ address works. A draft or unpublished page switches this off.
 */
export const usesBuiltInContactPage = async (clientGuid: string): Promise<boolean> => {
    const collections = await collectionRepository.list(clientGuid);
    if (!collections.some((c) => c.slug === RECIPE_COLLECTION.slug)) return false;
    for (const slug of CONTACT_PAGE_SLUGS) {
        const { draft, published } = await pageRepository.getBySlugAll(slug, clientGuid);
        if (draft || published) return false;
    }
    return true;
};

/** Old static "Contacts" page -> whichever contact page this tenant published. */
const findContactTarget = async (clientGuid: string): Promise<string | null> => {
    for (const slug of CONTACT_PAGE_SLUGS) {
        if (await pageRepository.getPublicBySlug(slug, clientGuid)) return `/${slug}`;
    }
    return null;
};

/** Old /drinks/ section: a matching category, otherwise the recipe archive. */
const findDrinksTarget = async (clientGuid: string): Promise<string | null> => {
    for (const segment of ["drinks", "napitki", "напитки"]) {
        const target = await findCategoryTarget(clientGuid, segment, 1);
        if (target) return target;
    }
    return findRecipeListTarget(clientGuid);
};

/** The recipe archive (or the tenant's first collection). */
const findRecipeListTarget = async (clientGuid: string): Promise<string | null> => {
    const collections = await collectionRepository.list(clientGuid);
    const recipes =
        collections.find((c) => c.slug === RECIPE_COLLECTION.slug) ?? collections[0];
    return recipes ? `/${recipes.basePath}` : null;
};

const MAX_SEARCH_TERM = 100;

/** Local search address for a term, or null when it is empty. */
export const searchTarget = (term: string): string | null => {
    const clean = term.replace(/\s+/g, " ").trim().slice(0, MAX_SEARCH_TERM);
    return clean ? `/search?${new URLSearchParams({ q: clean }).toString()}` : null;
};

/**
 * Old WordPress search address `/?s=word` -> `/search?q=word` (page kept).
 * Pure: takes the raw `s` and `paged`/`page` query values.
 */
export const legacySearchRedirect = (s: unknown, page?: unknown): string | null => {
    const first = (v: unknown) => (Array.isArray(v) ? v[0] : v);
    const term = first(s);
    if (typeof term !== "string") return null;
    const target = searchTarget(term);
    if (!target) return null;
    const n = Number(first(page));
    return Number.isInteger(n) && n > 1 && n <= MAX_PAGE ? `${target}&page=${n}` : target;
};

/**
 * Returns the new local URL (path plus optional query) for a legacy WordPress
 * path, or null when the path is not a known legacy pattern or nothing matches.
 * `segments` are the raw catch-all segments of the incoming request.
 */
export const resolveLegacyRedirect = async (
    clientGuid: string,
    segments: string[]
): Promise<string | null> => {
    let target: string | null = null;

    if (segments.length === 1 && segments[0] === "feed") {
        target = "/feed.xml";
    } else if (segments.length === 1 && ["contacts", "contact"].includes(segments[0])) {
        target = await findContactTarget(clientGuid);
        // /contacts itself renders the built-in page; only the alias redirects.
        if (!target && segments[0] === "contact" && (await usesBuiltInContactPage(clientGuid))) {
            target = "/contacts";
        }
    } else if (segments.length === 1 && segments[0] === "drinks") {
        target = await findDrinksTarget(clientGuid);
    } else if (segments.length === 2 && segments[0] === "author") {
        target = await findRecipeListTarget(clientGuid);
    } else if (segments.length === 2 && segments[0] === "tag") {
        // WordPress tag slugs are hyphenated words: search for them as words.
        target = searchTarget(safeDecode(segments[1]).replace(/-+/g, " "));
    } else if (segments.length === 2 && segments[0] === "search") {
        target = searchTarget(safeDecode(segments[1]));
    } else if (
        (segments.length === 1 && /^\d{4}$/.test(segments[0])) ||
        (segments.length === 2 && /^\d{4}$/.test(segments[0]) && /^\d{1,2}$/.test(segments[1]))
    ) {
        target = await findRecipeListTarget(clientGuid);
    } else if (segments.length === 2 && segments[0] === "page") {
        const page = parsePage(segments[1]);
        if (page) target = page > 1 ? `/?page=${page}` : "/";
    } else if (segments.length === 2 && segments[0] === "category") {
        target = await findCategoryTarget(clientGuid, segments[1], 1);
    } else if (
        segments.length === 4 &&
        segments[0] === "category" &&
        segments[2] === "page"
    ) {
        const page = parsePage(segments[3]);
        if (page) target = await findCategoryTarget(clientGuid, segments[1], page);
    } else if (
        segments.length === 3 &&
        /^\d{4}$/.test(segments[0]) &&
        /^\d{1,2}$/.test(segments[1])
    ) {
        target = await findEntryTarget(clientGuid, segments[2]);
    }

    return target && isSafeLocalPath(target.split("?")[0]) ? target : null;
};
