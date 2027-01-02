import type { Recipe } from "@/types/recipe";

/** Image URL that is safe to put in an <img src>: http(s), site-relative or a raster data URI. */
export const safeImageUrl = (value: unknown): string => {
    if (typeof value !== "string") return "";
    const v = value.trim();
    if (/^https?:\/\//i.test(v)) return v;
    if (/^\/(?!\/)/.test(v)) return v;
    if (/^data:image\/(png|jpe?g|gif|webp|avif);base64,[a-z0-9+/=]+$/i.test(v)) return v;
    return "";
};

/** Link target that is safe to put in an <a href>: http(s) only. */
export const safeLinkUrl = (value: unknown): string => {
    if (typeof value !== "string") return "";
    const v = value.trim();
    return /^https?:\/\/[^\s]+$/i.test(v) ? v : "";
};

export type RecipeVideo = { kind: "embed"; src: string } | { kind: "link"; href: string } | null;

const YT_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com", "youtu.be"]);
const VIMEO_HOSTS = new Set(["vimeo.com", "www.vimeo.com", "player.vimeo.com"]);
const YT_ID = /^[\w-]{6,20}$/;

/** Embeds only https YouTube/Vimeo videos; any other safe http(s) URL becomes a plain link. */
export const resolveVideo = (raw: string): RecipeVideo => {
    const href = safeLinkUrl(raw);
    if (!href) return null;
    let url: URL;
    try {
        url = new URL(href);
    } catch {
        return null;
    }
    if (url.protocol === "https:") {
        const host = url.hostname.toLowerCase();
        const parts = url.pathname.split("/").filter(Boolean);
        if (YT_HOSTS.has(host)) {
            const id =
                host === "youtu.be"
                    ? parts[0]
                    : parts[0] === "embed" || parts[0] === "shorts" || parts[0] === "live"
                      ? parts[1]
                      : url.searchParams.get("v");
            if (id && YT_ID.test(id)) return { kind: "embed", src: `https://www.youtube-nocookie.com/embed/${id}` };
        } else if (VIMEO_HOSTS.has(host)) {
            const id = [...parts].reverse().find((p) => /^\d+$/.test(p));
            if (id) return { kind: "embed", src: `https://player.vimeo.com/video/${id}` };
        }
    }
    return { kind: "link", href };
};

/** ISO 8601 duration such as PT1H30M, or undefined for no time. */
export const isoDuration = (minutes: number | null | undefined): string | undefined => {
    if (!minutes || minutes <= 0) return undefined;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return `PT${h ? `${h}H` : ""}${m ? `${m}M` : ""}`;
};

export const totalMinutes = (r: Pick<Recipe, "prepMinutes" | "cookMinutes">): number | null => {
    const sum = (r.prepMinutes ?? 0) + (r.cookMinutes ?? 0);
    return sum > 0 ? sum : null;
};

/** schema.org fields derived from a structured recipe. */
export const recipeSchemaFields = (r: Recipe): Record<string, unknown> => {
    const out: Record<string, unknown> = {};
    const ingredients = r.ingredientGroups.flatMap((g) => g.items).map(plainText);
    if (ingredients.length) out.recipeIngredient = ingredients;
    const sections = r.stepGroups.filter((g) => g.steps.some((s) => s.text));
    if (sections.length) {
        const step = (s: { text: string; image?: string }) => {
            const img = safeImageUrl(s.image);
            return { "@type": "HowToStep", text: plainText(s.text), ...(img && !img.startsWith("data:") ? { image: img } : {}) };
        };
        const named = sections.some((g) => g.title);
        out.recipeInstructions = named
            ? sections.map((g) => ({
                  "@type": "HowToSection",
                  name: g.title || undefined,
                  itemListElement: g.steps.filter((s) => s.text).map(step),
              }))
            : sections.flatMap((g) => g.steps.filter((s) => s.text).map(step));
    }
    const prep = isoDuration(r.prepMinutes);
    const cook = isoDuration(r.cookMinutes);
    const total = isoDuration(totalMinutes(r));
    if (prep) out.prepTime = prep;
    if (cook) out.cookTime = cook;
    if (total) out.totalTime = total;
    if (r.servings) out.recipeYield = r.servings;
    if (r.intro) out.description = plainText(r.intro);
    return out;
};

/** Short human label for a time, e.g. "1 ч 30 мин". */
export const formatMinutes = (minutes: number, h: string, m: string): string => {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return [hours ? `${hours} ${h}` : "", rest ? `${rest} ${m}` : ""].filter(Boolean).join(" ");
};

// ------------------------------------------------------------------- links

/** A piece of recipe text: plain, or a link ("[words](https://...)" or a bare address). */
export type TextPart = { text: string; href?: string };

const LINK_RE = /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|https?:\/\/[^\s<>()[\]]+/g;

/**
 * Splits text into plain and link parts. Only http(s) addresses become links;
 * nothing here is HTML, the caller renders parts as text and <a>.
 */
export const parseLinks = (text: string): TextPart[] => {
    const parts: TextPart[] = [];
    let last = 0;
    for (const m of text.matchAll(LINK_RE)) {
        const start = m.index ?? 0;
        if (start > last) parts.push({ text: text.slice(last, start) });
        if (m[1]) {
            parts.push({ text: m[1], href: m[2] });
        } else {
            const bare = m[0].replace(/[.,;:!?'"]+$/, "");
            parts.push({ text: bare, href: bare });
            if (bare.length < m[0].length) parts.push({ text: m[0].slice(bare.length) });
        }
        last = start + m[0].length;
    }
    if (last < text.length) parts.push({ text: text.slice(last) });
    return parts;
};

/** The same text without link markup: "[words](url)" becomes "words". */
export const plainText = (text: string): string =>
    text.replace(/\[([^\]\n]+)\]\(https?:\/\/[^\s)]+\)/g, "$1");
