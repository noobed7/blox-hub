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
    /** Extra photos, beyond the entry's cover image and per-step photos. */
    photos: string[];
}

/** What an entry saved before the recipe field existed still holds. */
export interface LegacyRecipe {
    ingredients: string[];
    html: string;
    prepTime: string;
    servings: string;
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
    photos: [],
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
        photos: list(value.photos).map(str).filter(Boolean),
    };
    const hasContent = Object.values(recipe).some((v) =>
        Array.isArray(v) ? v.length > 0 : Boolean(v)
    );
    return hasContent ? recipe : null;
};

/** Reads an entry's data: the structured recipe if saved, else the old fields. */
export const readRecipe = (
    data: Record<string, unknown>
): { recipe: Recipe; legacy?: undefined } | { recipe?: undefined; legacy: LegacyRecipe } => {
    const recipe = normalizeRecipe(data.recipe);
    if (recipe) return { recipe };
    return {
        legacy: {
            ingredients: list(data.ingredients)
                .map((i) => (typeof i === "string" ? i : isRecord(i) ? str(i.text) : ""))
                .filter(Boolean),
            html: str(data.body),
            prepTime: str(data.prepTime),
            servings: str(data.servings),
        },
    };
};
