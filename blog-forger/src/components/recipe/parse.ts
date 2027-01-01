/**
 * Pure helpers for the recipe editor: splitting pasted text into the structured
 * recipe. No React, no network.
 */
import {
    emptyRecipe,
    type Recipe,
    type RecipeIngredientGroup,
    type RecipeStep,
    type RecipeStepGroup,
} from "@/lib/recipe";

// ---------------------------------------------------------------- headings

export type Section = "ingredients" | "steps" | "notes";

const HEADINGS: Record<Section, string[]> = {
    ingredients: [
        "продукти",
        "нужните продукти",
        "необходими продукти",
        "необходимите продукти",
        "съставки",
        "ingredients",
        "you will need",
    ],
    steps: [
        "приготвяне",
        "начин на приготвяне",
        "начин на приготвене",
        "изпълнение",
        "метод",
        "method",
        "directions",
        "instructions",
        "steps",
        "preparation",
        "how to make it",
    ],
    notes: ["бележки", "бележка", "съвети", "съвет", "notes", "note", "tips", "tip"],
};

const normalizeHeading = (line: string): string =>
    line
        .toLowerCase()
        .replace(/[#*_>:\-–—.!]/g, " ")
        .replace(/\s+/g, " ")
        .trim();

/** The section a line names (a heading on its own line), or null. */
export const headingSection = (line: string): Section | null => {
    const h = normalizeHeading(line);
    if (!h || h.length > 40) return null;
    for (const section of Object.keys(HEADINGS) as Section[]) {
        if (HEADINGS[section].includes(h)) return section;
    }
    return null;
};

// ------------------------------------------------------------ text helpers

const BULLET = /^\s*(?:[-–—•·*▪►✓✔]|\d+[.)])\s+/;
const NUMBERED = /^\s*\d+\s*[.)]\s+/;

/** Lines of pasted text: trimmed, blanks dropped, list bullets removed. */
export const splitLines = (text: string): string[] =>
    text
        .split(/\r?\n/)
        .map((l) => l.replace(BULLET, "").trim())
        .filter(Boolean);

/** Ingredient lines: like splitLines, but "2 яйца" style quantities are kept. */
export const splitIngredientLines = (text: string): string[] =>
    text
        .split(/\r?\n/)
        .map((l) => l.replace(/^\s*(?:[-–—•·*▪►✓✔])\s+/, "").trim())
        .filter(Boolean);

/**
 * Step texts from pasted text. Blank-line separated paragraphs are one step
 * each; without blank lines every line is a step. "1." numbering is removed.
 */
export const splitSteps = (text: string): string[] => {
    const cleaned = text.replace(/\r\n?/g, "\n").trim();
    if (!cleaned) return [];
    const paragraphs = cleaned.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    const singleParagraph = paragraphs.length === 1;
    const blocks: string[] = [];
    for (const p of paragraphs) {
        const lines = p.split("\n").map((l) => l.trim()).filter(Boolean);
        if (lines.some((l) => NUMBERED.test(l))) {
            // Each numbered line starts a step; other lines continue the previous one.
            for (const l of lines) {
                if (NUMBERED.test(l) || !blocks.length) blocks.push(l);
                else blocks[blocks.length - 1] += ` ${l}`;
            }
        } else if (singleParagraph) {
            blocks.push(...lines);
        } else {
            blocks.push(lines.join(" "));
        }
    }
    return blocks
        .map((b) => b.replace(NUMBERED, "").replace(/^\s*[-–—•·*]\s+/, "").trim())
        .filter(Boolean);
};

export interface SplitRecipeText {
    intro: string;
    ingredients: string[];
    steps: string[];
    notes: string;
    /** True when at least one heading was recognised. */
    foundHeadings: boolean;
}

/** Splits a whole pasted recipe into intro / ingredients / steps / notes. */
export const splitRecipeText = (text: string): SplitRecipeText => {
    const buckets: Record<"intro" | Section, string[]> = {
        intro: [],
        ingredients: [],
        steps: [],
        notes: [],
    };
    let current: "intro" | Section = "intro";
    let foundHeadings = false;
    for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
        const section = headingSection(raw);
        if (section) {
            current = section;
            foundHeadings = true;
            continue;
        }
        buckets[current].push(raw);
    }
    const join = (lines: string[]) => lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    return {
        intro: join(buckets.intro),
        ingredients: splitIngredientLines(buckets.ingredients.join("\n")),
        steps: splitSteps(buckets.steps.join("\n")),
        notes: join(buckets.notes),
        foundHeadings,
    };
};

/**
 * Adds split text to a recipe without replacing anything already there:
 * intro/notes are appended as new paragraphs, ingredients and steps are
 * appended to the last group (a group is created only if there is none).
 */
export const mergeSplitIntoRecipe = (
    recipe: Recipe,
    split: Pick<SplitRecipeText, "intro" | "ingredients" | "steps" | "notes">
): Recipe => {
    const append = (a: string, b: string) =>
        b.trim() ? (a.trim() ? `${a.trim()}\n\n${b.trim()}` : b.trim()) : a;
    const ingredientGroups: RecipeIngredientGroup[] = recipe.ingredientGroups.map((g) => ({
        ...g,
        items: [...g.items],
    }));
    if (split.ingredients.length) {
        if (!ingredientGroups.length) ingredientGroups.push({ title: "", items: [] });
        const last = ingredientGroups[ingredientGroups.length - 1];
        last.items = [...last.items.filter((i) => i.trim()), ...split.ingredients];
    }
    const stepGroups: RecipeStepGroup[] = recipe.stepGroups.map((g) => ({
        ...g,
        steps: [...g.steps],
    }));
    if (split.steps.length) {
        if (!stepGroups.length) stepGroups.push({ title: "", steps: [] });
        const last = stepGroups[stepGroups.length - 1];
        last.steps = [
            ...last.steps.filter((s) => s.text.trim() || s.image),
            ...split.steps.map((text): RecipeStep => ({ text })),
        ];
    }
    return {
        ...recipe,
        intro: append(recipe.intro, split.intro),
        notes: append(recipe.notes, split.notes),
        ingredientGroups,
        stepGroups,
    };
};

/** Make any stored value safe to edit: right shapes, blank rows kept. */
export const coerceRecipe = (value: unknown): Recipe => {
    const base = emptyRecipe();
    if (!value || typeof value !== "object" || Array.isArray(value)) return base;
    const v = value as Record<string, unknown>;
    const s = (x: unknown) => (typeof x === "string" ? x : "");
    const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x > 0 ? x : null);
    const arr = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
    const rec = (x: unknown): Record<string, unknown> =>
        x && typeof x === "object" ? (x as Record<string, unknown>) : {};
    return {
        intro: s(v.intro),
        prepMinutes: num(v.prepMinutes),
        cookMinutes: num(v.cookMinutes),
        servings: s(v.servings),
        ingredientGroups: arr(v.ingredientGroups).map((g) => ({
            title: s(rec(g).title),
            items: arr(rec(g).items).map(s),
        })),
        stepGroups: arr(v.stepGroups).map((g) => ({
            title: s(rec(g).title),
            steps: arr(rec(g).steps).map((st) => ({
                text: s(rec(st).text),
                ...(s(rec(st).image) ? { image: s(rec(st).image) } : {}),
            })),
        })),
        notes: s(v.notes),
        videoUrl: s(v.videoUrl),
        introPhotos: arr(v.introPhotos).map(s).filter(Boolean),
        ingredientPhotos: arr(v.ingredientPhotos).map(s).filter(Boolean),
        photos: arr(v.photos).map(s).filter(Boolean),
        tags: arr(v.tags).map(s),
    };
};
