import { z } from "zod";
import { ENTRY_STATUS } from "@/constants/entryStatus";

/**
 * Field types a collection can declare. Deliberately parallel to the admin
 * builder's FieldDef controls so the entry editor can reuse the same widgets.
 */
export const COLLECTION_FIELD_TYPES = [
    "text",
    "textarea",
    "richtext",
    "number",
    "image",
    "boolean",
    "select",
    "date",
    "list",
    "category",
    "recipe",
] as const;

export type CollectionFieldType = (typeof COLLECTION_FIELD_TYPES)[number];

export interface CollectionFieldOption {
    label: string;
    value: string;
}

/** A single field in a collection's schema (stored in collections.fields). */
export interface CollectionField {
    key: string;
    label: string;
    type: CollectionFieldType;
    required?: boolean;
    help?: string;
    /** For `select` fields. */
    options?: CollectionFieldOption[];
    /** For `list` fields: the shape of each item. */
    listItemFields?: CollectionField[];
}

const fieldOptionSchema = z.object({
    label: z.string().min(1).max(255),
    value: z.string().min(1).max(255),
});

// `list` nesting is capped at one level (items with simple fields), which keeps
// both the editor and validation tractable.
const simpleFieldSchema = z.object({
    key: z.string().min(1).max(64).regex(/^[a-zA-Z][a-zA-Z0-9_]*$/, "Key must be alphanumeric"),
    label: z.string().min(1).max(255),
    type: z.enum(COLLECTION_FIELD_TYPES),
    required: z.boolean().optional(),
    help: z.string().max(512).optional(),
    options: z.array(fieldOptionSchema).optional(),
});

export const collectionFieldSchema = simpleFieldSchema.extend({
    listItemFields: z.array(simpleFieldSchema).optional(),
});

export const createCollectionSchema = z.object({
    name: z.string().min(1).max(255),
    namePlural: z.string().min(1).max(255),
    basePath: z.string().min(1).max(255),
    categoryBasePath: z.string().min(1).max(255).optional(),
    hasCategories: z.boolean().optional(),
    fields: z.array(collectionFieldSchema).default([]),
    singleTemplatePageId: z.string().uuid().nullable().optional(),
    archiveTemplatePageId: z.string().uuid().nullable().optional(),
});

export const updateCollectionSchema = createCollectionSchema.partial();

export const createEntrySchema = z.object({
    title: z.string().min(1).max(255),
    excerpt: z.string().max(1024).nullable().optional(),
    status: z.enum([ENTRY_STATUS.DRAFT, ENTRY_STATUS.PUBLISHED]).default(ENTRY_STATUS.DRAFT),
    data: z.record(z.string(), z.unknown()).default({}),
    categoryIds: z.array(z.string().uuid()).default([]),
});

export const updateEntrySchema = createEntrySchema.partial();

export const createCategorySchema = z.object({
    collectionId: z.string().uuid().nullable().optional(),
    parentId: z.string().uuid().nullable().optional(),
    name: z.string().min(1).max(255),
    description: z.string().max(1024).nullable().optional(),
    image: z.string().max(1024).nullable().optional(),
});

export const updateCategorySchema = createCategorySchema.partial();

export type CreateCollectionInput = z.infer<typeof createCollectionSchema>;
export type UpdateCollectionInput = z.infer<typeof updateCollectionSchema>;
export type CreateEntryInput = z.infer<typeof createEntrySchema>;
export type UpdateEntryInput = z.infer<typeof updateEntrySchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
