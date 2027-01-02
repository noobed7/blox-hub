import type { CollectionField } from "@/src/types/collection";
import type { EntryStatus } from "@/constants/entryStatus";

type CollectionRow = {
    id: string;
    name: string;
    namePlural: string;
    slug: string;
    basePath: string;
    categoryBasePath: string;
    hasCategories: boolean;
    fields: CollectionField[];
    singleTemplatePageId: string | null;
    archiveTemplatePageId: string | null;
    createdAt: Date;
    updatedAt: Date;
    [key: string]: unknown;
};

export type CollectionResponse = {
    id: string;
    name: string;
    namePlural: string;
    slug: string;
    basePath: string;
    categoryBasePath: string;
    hasCategories: boolean;
    fields: CollectionField[];
    singleTemplatePageId: string | null;
    archiveTemplatePageId: string | null;
    entryCount?: number;
    createdAt: string;
    updatedAt: string;
};

export const toCollectionResponse = (
    row: CollectionRow,
    entryCount?: number
): CollectionResponse => ({
    id: row.id,
    name: row.name,
    namePlural: row.namePlural,
    slug: row.slug,
    basePath: row.basePath,
    categoryBasePath: row.categoryBasePath,
    hasCategories: row.hasCategories,
    fields: row.fields ?? [],
    singleTemplatePageId: row.singleTemplatePageId,
    archiveTemplatePageId: row.archiveTemplatePageId,
    ...(entryCount !== undefined ? { entryCount } : {}),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
});

type EntryRow = {
    id: string;
    collectionId: string;
    slug: string;
    title: string;
    excerpt: string | null;
    status: EntryStatus;
    data: Record<string, unknown>;
    publishedOn: Date | null;
    createdOn: Date;
    editedOn: Date | null;
    [key: string]: unknown;
};

export type EntryResponse = {
    id: string;
    collectionId: string;
    slug: string;
    title: string;
    excerpt: string | null;
    status: EntryStatus;
    data: Record<string, unknown>;
    categoryIds: string[];
    publishedOn: string | null;
    createdOn: string;
    editedOn: string | null;
};

export const toEntryResponse = (
    row: EntryRow,
    categoryIds: string[] = []
): EntryResponse => ({
    id: row.id,
    collectionId: row.collectionId,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    status: row.status,
    data: row.data ?? {},
    categoryIds,
    publishedOn: row.publishedOn ? row.publishedOn.toISOString() : null,
    createdOn: row.createdOn.toISOString(),
    editedOn: row.editedOn ? row.editedOn.toISOString() : null,
});

type CategoryRow = {
    id: string;
    collectionId: string | null;
    parentId: string | null;
    name: string;
    slug: string;
    description: string | null;
    image: string | null;
    createdAt: Date;
    [key: string]: unknown;
};

export type CategoryResponse = {
    id: string;
    collectionId: string | null;
    parentId: string | null;
    name: string;
    slug: string;
    description: string | null;
    image: string | null;
    createdAt: string;
};

export const toCategoryResponse = (row: CategoryRow): CategoryResponse => ({
    id: row.id,
    collectionId: row.collectionId,
    parentId: row.parentId,
    name: row.name,
    slug: row.slug,
    description: row.description,
    image: row.image,
    createdAt: row.createdAt.toISOString(),
});
