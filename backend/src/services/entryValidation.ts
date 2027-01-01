import { BadRequestError } from "@/lib/errors";
import { normalizeRecipe } from "@/types/recipe";
import type { CollectionField } from "@/types/collection";

const MAX_RECIPE_GROUPS = 50;
const MAX_RECIPE_ROWS = 300;
const MAX_RECIPE_TEXT = 20000;
const MAX_RECIPE_URL = 2000;

const isObject = (v: unknown): v is Record<string, unknown> =>
    typeof v === "object" && v !== null && !Array.isArray(v);

/** A recipe must be an object with bounded group / row / text sizes. */
const isValidRecipeShape = (v: unknown): boolean => {
    if (!isObject(v)) return false;
    const text = (x: unknown, max = MAX_RECIPE_TEXT) => x === undefined || (typeof x === "string" && x.length <= max);
    const arr = (x: unknown, max: number) => x === undefined || (Array.isArray(x) && x.length <= max);
    if (!text(v.intro) || !text(v.notes) || !text(v.servings, 200) || !text(v.videoUrl, MAX_RECIPE_URL)) return false;
    for (const k of ["prepMinutes", "cookMinutes"]) {
        const n = v[k];
        if (n !== undefined && n !== null && !(typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 100000)) return false;
    }
    for (const k of ["photos", "introPhotos", "ingredientPhotos"]) {
        const list = v[k];
        if (!arr(list, MAX_RECIPE_ROWS)) return false;
        if (Array.isArray(list) && !list.every((p) => typeof p === "string" && p.length <= MAX_RECIPE_URL)) return false;
    }
    if (!arr(v.tags, 100)) return false;
    if (Array.isArray(v.tags) && !v.tags.every((t) => typeof t === "string" && t.length <= 100)) return false;
    if (!arr(v.ingredientGroups, MAX_RECIPE_GROUPS) || !arr(v.stepGroups, MAX_RECIPE_GROUPS)) return false;
    for (const g of (v.ingredientGroups as unknown[]) ?? []) {
        if (!isObject(g) || !text(g.title, 500) || !arr(g.items, MAX_RECIPE_ROWS)) return false;
        if (Array.isArray(g.items) && !g.items.every((i) => typeof i === "string" && i.length <= 1000)) return false;
    }
    for (const g of (v.stepGroups as unknown[]) ?? []) {
        if (!isObject(g) || !text(g.title, 500) || !arr(g.steps, MAX_RECIPE_ROWS)) return false;
        for (const s of (g.steps as unknown[]) ?? []) {
            if (!isObject(s) || !text(s.text) || !text(s.image, 5_000_000)) return false;
        }
    }
    return true;
};

const isEmpty = (v: unknown) =>
    v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0);

const hasValidType = (field: CollectionField, v: unknown): boolean => {
    switch (field.type) {
        case "number":
            return Number.isFinite(Number(v));
        case "boolean":
            return typeof v === "boolean";
        case "list":
            return Array.isArray(v);
        case "recipe":
            return isValidRecipeShape(v);
        case "image":
            return typeof v === "string" && /^(https?:\/\/|\/|data:image\/)/.test(v);
        default:
            return typeof v === "string";
    }
};

/** Checks entry data against the collection's fields. Drafts may be incomplete. */
export const assertValidEntryData = (
    fields: CollectionField[],
    data: Record<string, unknown>,
    requireAll: boolean
): void => {
    for (const field of fields) {
        const value = data[field.key];
        if (field.type === "recipe") {
            if (value !== undefined && value !== null && !isValidRecipeShape(value)) {
                throw new BadRequestError(`"${field.label}" has an invalid value`);
            }
            if (requireAll && field.required && !normalizeRecipe(value)) {
                throw new BadRequestError(`"${field.label}" is required`);
            }
            continue;
        }
        if (isEmpty(value)) {
            if (requireAll && field.required) {
                throw new BadRequestError(`"${field.label}" is required`);
            }
            continue;
        }
        if (!hasValidType(field, value)) {
            throw new BadRequestError(`"${field.label}" has an invalid value`);
        }
    }
};
