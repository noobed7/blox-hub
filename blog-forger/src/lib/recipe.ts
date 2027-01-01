/**
 * The single source of truth for a recipe's content, stored in
 * entry.data.recipe (field type "recipe"). All strings are plain text.
 * Mirrored verbatim from backend/src/types/recipe.ts: change both together.
 */
export interface RecipeIngredientGroup {
    /** Empty for the main / only group. */
    title: string;
    items: string[];
}

export interface RecipeStep {
    text: string;
    image?: string;
}

export interface RecipeStepGroup {
    title: string;
    steps: RecipeStep[];
}

export interface Recipe {
    intro: string;
    prepMinutes: number | null;
    cookMinutes: number | null;
    servings: string;
    ingredientGroups: RecipeIngredientGroup[];
    stepGroups: RecipeStepGroup[];
    notes: string;
    videoUrl: string;
    /** Photos shown right after the intro. */
    introPhotos: string[];
    /** Photos shown between the ingredients and the method. */
    ingredientPhotos: string[];
    /** Extra photos at the end, beyond the entry's cover image and per-step photos. */
    photos: string[];
    /** Short labels such as "lowcarb"; each links to /recipes?tag=name. */
    tags: string[];
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
    typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const minutes = (v: unknown): number | null =>
    typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v) : null;

export const emptyRecipe = (): Recipe => ({
    intro: "",
    prepMinutes: null,
    cookMinutes: null,
    servings: "",
    ingredientGroups: [],
    stepGroups: [],
    notes: "",
    videoUrl: "",
    introPhotos: [],
    ingredientPhotos: [],
    photos: [],
    tags: [],
});

/** Cleans a stored value, dropping blank rows. Null when there is no content. */
export const normalizeRecipe = (value: unknown): Recipe | null => {
    if (!isRecord(value)) return null;
    const recipe: Recipe = {
        intro: str(value.intro).trim(),
        prepMinutes: minutes(value.prepMinutes),
        cookMinutes: minutes(value.cookMinutes),
        servings: str(value.servings).trim(),
        ingredientGroups: list(value.ingredientGroups)
            .filter(isRecord)
            .map((g) => ({
                title: str(g.title).trim(),
                items: list(g.items).map((i) => str(i).trim()).filter(Boolean),
            }))
            .filter((g) => g.items.length),
        stepGroups: list(value.stepGroups)
            .filter(isRecord)
            .map((g) => ({
                title: str(g.title).trim(),
                steps: list(g.steps)
                    .filter(isRecord)
                    .map((s) => ({
                        text: str(s.text).trim(),
                        ...(str(s.image) ? { image: str(s.image) } : {}),
                    }))
                    .filter((s) => s.text || s.image),
            }))
            .filter((g) => g.steps.length),
        notes: str(value.notes).trim(),
        videoUrl: str(value.videoUrl).trim(),
        introPhotos: list(value.introPhotos).map(str).filter(Boolean),
        ingredientPhotos: list(value.ingredientPhotos).map(str).filter(Boolean),
        photos: list(value.photos).map(str).filter(Boolean),
        tags: [...new Set(list(value.tags).map((t) => str(t).trim()).filter(Boolean))],
    };
    const hasContent = Object.values(recipe).some((v) =>
        Array.isArray(v) ? v.length > 0 : Boolean(v)
    );
    return hasContent ? recipe : null;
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
