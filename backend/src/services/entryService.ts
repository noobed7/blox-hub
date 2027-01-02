import { commentRepository } from "@/repository/commentRepository";
import { entryRepository } from "@/repository/entryRepository";
import { collectionRepository } from "@/repository/collectionRepository";
import { categoryRepository } from "@/repository/categoryRepository";
import { toEntryResponse } from "@/mappers/collectionMappers";
import { CollectionField, CreateEntryInput, UpdateEntryInput } from "@/types/collection";
import { assertValidEntryData } from "@/services/entryValidation";
import { ENTRY_STATUS, EntryStatus } from "@/constants/entryStatus";
import { BadRequestError, NotFoundError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { withTransaction } from "@/db";
import { slugify } from "@/utils/helpers";

type ListParams = {
    page: number;
    limit: number;
    status?: EntryStatus;
    categoryId?: string;
    search?: string;
    orderBy?: "publishedOn" | "title" | "createdOn";
    order?: "asc" | "desc";
};

const uniqueSlug = async (
    collectionId: string,
    clientGuid: string,
    title: string,
    excludeId?: string
): Promise<string> => {
    const base = slugify(title);
    if (!base) {
        throw new BadRequestError("Title does not produce a valid slug");
    }
    let candidate = base;
    let suffix = 1;
    // Try base, then base-2, base-3, ... until free (ignoring the entry itself).
    for (;;) {
        const existing = await entryRepository.getBySlug(collectionId, candidate, clientGuid);
        if (!existing || existing.id === excludeId) {
            return candidate;
        }
        suffix += 1;
        candidate = `${base}-${suffix}`;
    }
};

const assertOwnCategories = async (
    categoryIds: string[],
    collectionId: string,
    clientGuid: string
) => {
    const found = await categoryRepository.getByIds(categoryIds, clientGuid);
    const usable = found.filter((c) => c.collectionId === null || c.collectionId === collectionId);
    if (usable.length !== new Set(categoryIds).size) {
        throw new BadRequestError("Category not found in this collection");
    }
};

export const entryService = {
    listEntries: async (
        collectionId: string,
        clientGuid: string,
        params: ListParams
    ) => {
        const collection = await collectionRepository.getById(collectionId, clientGuid);
        if (!collection) {
            throw new NotFoundError("Collection not found");
        }

        const offset = (params.page - 1) * params.limit;
        const { rows, total } = await entryRepository.listByCollection(clientGuid, collectionId, {
            status: params.status,
            categoryId: params.categoryId,
            search: params.search,
            limit: params.limit,
            offset,
            orderBy: params.orderBy,
            order: params.order,
        });

        const categoryMap = await entryRepository.getCategoryIdsForEntries(rows.map((r) => r.id));
        const entries = rows.map((row) => toEntryResponse(row, categoryMap.get(row.id) ?? []));

        logger.info({ clientGuid, collectionId, count: rows.length }, "Entries listed");
        return {
            entries,
            total,
            page: params.page,
            limit: params.limit,
            totalPages: Math.ceil(total / params.limit),
        };
    },

    getEntry: async (id: string, clientGuid: string) => {
        const row = await entryRepository.getById(id, clientGuid);
        if (!row) {
            throw new NotFoundError("Entry not found");
        }
        const categoryIds = await entryRepository.getCategoryIds(id);
        return toEntryResponse(row, categoryIds);
    },

    createEntry: async (
        collectionId: string,
        input: CreateEntryInput,
        clientGuid: string
    ) => {
        const collection = await collectionRepository.getById(collectionId, clientGuid);
        if (!collection) {
            throw new NotFoundError("Collection not found");
        }

        const categoryIds = [...new Set(input.categoryIds ?? [])];
        await assertOwnCategories(categoryIds, collectionId, clientGuid);
        assertValidEntryData(
            (collection.fields ?? []) as CollectionField[],
            input.data ?? {},
            input.status === ENTRY_STATUS.PUBLISHED
        );

        const slug = await uniqueSlug(collectionId, clientGuid, input.title);
        const now = new Date();
        const status = input.status ?? ENTRY_STATUS.DRAFT;

        const created = await withTransaction(async (tx) => {
            const entry = await entryRepository.create(
                {
                    clientGuid,
                    collectionId,
                    slug,
                    title: input.title,
                    excerpt: input.excerpt ?? null,
                    status,
                    data: input.data ?? {},
                    publishedOn: status === ENTRY_STATUS.PUBLISHED ? now : null,
                    editedOn: now,
                },
                tx
            );
            await entryRepository.setCategories(entry.id, categoryIds, clientGuid, tx);
            return entry;
        });

        logger.info({ clientGuid, entryId: created.id, collectionId }, "Entry created");
        return toEntryResponse(created, categoryIds);
    },

    updateEntry: async (id: string, input: UpdateEntryInput, clientGuid: string) => {
        const existing = await entryRepository.getById(id, clientGuid);
        if (!existing) {
            throw new NotFoundError("Entry not found");
        }

        const nextCategoryIds = input.categoryIds && [...new Set(input.categoryIds)];
        if (nextCategoryIds) {
            await assertOwnCategories(nextCategoryIds, existing.collectionId, clientGuid);
        }
        if (input.data !== undefined || input.status !== undefined) {
            const collection = await collectionRepository.getById(existing.collectionId, clientGuid);
            assertValidEntryData(
                (collection?.fields ?? []) as CollectionField[],
                input.data ?? (existing.data as Record<string, unknown>),
                (input.status ?? existing.status) === ENTRY_STATUS.PUBLISHED
            );
        }

        const now = new Date();
        const patch: Record<string, unknown> = { editedOn: now };

        if (input.title !== undefined && input.title !== existing.title) {
            patch.title = input.title;
            // Keep the URL of anything that has already been public.
            if (!existing.publishedOn) {
                patch.slug = await uniqueSlug(existing.collectionId, clientGuid, input.title, id);
            }
        }
        if (input.excerpt !== undefined) patch.excerpt = input.excerpt;
        if (input.data !== undefined) patch.data = input.data;

        if (input.status !== undefined) {
            patch.status = input.status;
            if (input.status === ENTRY_STATUS.PUBLISHED && !existing.publishedOn) {
                patch.publishedOn = now;
            }
        }

        const updated = await withTransaction(async (tx) => {
            const row = await entryRepository.update(id, clientGuid, patch, tx);
            if (!row) {
                throw new NotFoundError("Entry not found");
            }
            if (nextCategoryIds) {
                await entryRepository.setCategories(id, nextCategoryIds, clientGuid, tx);
            }
            return row;
        });

        const categoryIds =
            nextCategoryIds !== undefined
                ? nextCategoryIds
                : await entryRepository.getCategoryIds(id);

        logger.info({ clientGuid, entryId: id }, "Entry updated");
        return toEntryResponse(updated, categoryIds);
    },

    deleteEntry: async (id: string, clientGuid: string) => {
        await withTransaction(async (tx) => {
            await commentRepository.deleteByEntryId(id, clientGuid, tx);
            const deleted = await entryRepository.delete(id, clientGuid, tx);
            if (!deleted) {
                throw new NotFoundError("Entry not found");
            }
        });
        logger.info({ clientGuid, entryId: id }, "Entry deleted");
    },

    // --- public ---

    listPublicEntries: async (
        collectionSlug: string,
        clientGuid: string,
        params: { categorySlug?: string; page: number; limit: number }
    ) => {
        const collection = await collectionRepository.getBySlug(collectionSlug, clientGuid);
        if (!collection) {
            throw new NotFoundError("Collection not found");
        }

        let categoryId: string | undefined;
        if (params.categorySlug) {
            const category = await categoryRepository.getUsableBySlug(
                params.categorySlug,
                clientGuid,
                collection.id
            );
            if (!category) {
                throw new NotFoundError("Category not found");
            }
            categoryId = category.id;
        }

        const offset = (params.page - 1) * params.limit;
        const { rows, total } = await entryRepository.listByCollection(clientGuid, collection.id, {
            status: ENTRY_STATUS.PUBLISHED,
            categoryId,
            limit: params.limit,
            offset,
            orderBy: "publishedOn",
            order: "desc",
        });

        const categoryMap = await entryRepository.getCategoryIdsForEntries(rows.map((r) => r.id));
        const entries = rows.map((row) => toEntryResponse(row, categoryMap.get(row.id) ?? []));

        return {
            entries,
            total,
            page: params.page,
            limit: params.limit,
            totalPages: Math.ceil(total / params.limit),
        };
    },

    getPublicEntry: async (collectionSlug: string, entrySlug: string, clientGuid: string) => {
        const collection = await collectionRepository.getBySlug(collectionSlug, clientGuid);
        if (!collection) {
            throw new NotFoundError("Collection not found");
        }
        const row = await entryRepository.getBySlug(
            collection.id,
            entrySlug,
            clientGuid,
            ENTRY_STATUS.PUBLISHED
        );
        if (!row) {
            throw new NotFoundError("Entry not found");
        }
        const categoryIds = await entryRepository.getCategoryIds(row.id);
        return toEntryResponse(row, categoryIds);
    },
};
