import { BadRequestError } from "@/lib/errors";
import type { CollectionField } from "@/types/collection";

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
