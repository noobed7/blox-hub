/**
 * Pure helpers for SEO output (canonical/social URLs, sitemap, RSS, JSON-LD).
 * Nothing here touches the database; callers pass in already tenant-scoped data.
 */

/** Origin for a tenant host. Only call with a host that resolved to a tenant. */
export const siteOrigin = (host: string): string => {
    const isLocal = host.startsWith("localhost") || host.startsWith("127.0.0.1");
    return `${isLocal ? "http" : "https"}://${host}`;
};

/** Absolute URL for a path on the tenant origin (percent-encodes as needed). */
export const absoluteUrl = (origin: string, path: string): string =>
    new URL(path, origin).toString();

/** Absolute http(s) URL for an image reference, or undefined if unusable. */
export const absoluteImageUrl = (origin: string, src: unknown): string | undefined => {
    if (typeof src !== "string" || !src.trim()) return undefined;
    try {
        const url = new URL(src.trim(), origin);
        return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : undefined;
    } catch {
        return undefined;
    }
};

/** XML text/attribute escaping for sitemap and RSS output. */
export const xmlEscape = (value: string): string =>
    value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");

/**
 * Serialises a value for an inline <script type="application/ld+json">.
 * Escapes characters that could close the script element or break out of the
 * JSON string context, so tenant-supplied text cannot inject markup.
 */
export const serializeJsonLd = (value: unknown): string =>
    JSON.stringify(value)
        .replace(/</g, "\\u003c")
        .replace(/>/g, "\\u003e")
        .replace(/&/g, "\\u0026")
        .replace(/\u2028/g, "\\u2028")
        .replace(/\u2029/g, "\\u2029");

const compact = (items: (string | null | undefined)[]): string[] =>
    items.map((v) => (v ?? "").trim()).filter(Boolean);

export type RecipeJsonLdInput = {
    url: string;
    name: string;
    description?: string | null;
    image?: string | null;
    datePublished?: string | null;
    dateModified?: string | null;
    categories?: string[];
    ingredients?: string[];
    servings?: string | null;
    /** Structured recipe fields (from recipeSchemaFields); they override the legacy ones. */
    structured?: Record<string, unknown>;
};

/** schema.org Recipe object for a recipe entry page. Empty fields are omitted. */
export const buildRecipeJsonLd = (input: RecipeJsonLdInput): Record<string, unknown> => {
    const ingredients = compact(input.ingredients ?? []);
    const categories = compact(input.categories ?? []);
    const servings = input.servings?.trim();
    const description = input.description?.trim();
    const image = input.image ? [input.image] : undefined;

    const recipe: Record<string, unknown> = {
        "@context": "https://schema.org",
        "@type": "Recipe",
        name: input.name,
        url: input.url,
        "@id": input.url,
    };
    if (description) recipe.description = description;
    if (image) recipe.image = image;
    if (input.datePublished) recipe.datePublished = input.datePublished;
    if (input.dateModified) recipe.dateModified = input.dateModified;
    if (categories.length) recipe.recipeCategory = categories;
    if (ingredients.length) recipe.recipeIngredient = ingredients;
    if (servings) recipe.recipeYield = servings;
    if (input.structured) {
        const { description: d, ...rest } = input.structured;
        Object.assign(recipe, rest);
        if (!description && typeof d === "string" && d) recipe.description = d;
    }
    return recipe;
};

/** RFC 822 date for RSS pubDate. */
export const rfc822 = (date: Date): string => date.toUTCString();
