import { collectionRepository } from "@/repository/collectionRepository";
import { entryRepository } from "@/repository/entryRepository";
import { categoryRepository } from "@/repository/categoryRepository";
import { pageRepository } from "@/repository/pageRepository";
import { toCollectionResponse } from "@/mappers/collectionMappers";
import { CreateCollectionInput, UpdateCollectionInput } from "@/types/collection";
import { BadRequestError, ConflictError, NotFoundError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { slugify } from "@/utils/helpers";

const RESERVED_BASE_PATHS = new Set(["api", "_next", "admin"]);

const assertOwnPages = async (ids: (string | null | undefined)[], clientGuid: string) => {
    for (const id of ids) {
        if (id && !(await pageRepository.getById(id, clientGuid))) {
            throw new BadRequestError("Template page not found");
        }
    }
};

const assertNoStaticPage = async (basePath: string, clientGuid: string) => {
    if (await pageRepository.getPublicBySlug(basePath, clientGuid)) {
        throw new ConflictError("A page already uses this base path");
    }
};

export const collectionService = {
    listCollections: async (clientGuid: string) => {
        const rows = await collectionRepository.list(clientGuid);
        const withCounts = await Promise.all(
            rows.map(async (row) => {
                const entryCount = await entryRepository.countByCollection(row.id, clientGuid);
                return toCollectionResponse(row, entryCount);
            })
        );
        logger.info({ clientGuid, count: rows.length }, "Collections listed");
        return withCounts;
    },

    getCollection: async (id: string, clientGuid: string) => {
        const row = await collectionRepository.getById(id, clientGuid);
        if (!row) {
            throw new NotFoundError("Collection not found");
        }
        const entryCount = await entryRepository.countByCollection(row.id, clientGuid);
        return toCollectionResponse(row, entryCount);
    },

    createCollection: async (input: CreateCollectionInput, clientGuid: string) => {
        const slug = slugify(input.name);
        if (!slug) {
            throw new BadRequestError("Collection name does not produce a valid slug");
        }

        const basePath = slugify(input.basePath || slug);
        if (!basePath || RESERVED_BASE_PATHS.has(basePath)) {
            throw new BadRequestError("Invalid base path");
        }

        const [slugTaken, pathTaken] = await Promise.all([
            collectionRepository.getBySlug(slug, clientGuid),
            collectionRepository.getByBasePath(basePath, clientGuid),
        ]);
        if (slugTaken) {
            throw new ConflictError("A collection with this name already exists");
        }
        if (pathTaken) {
            throw new ConflictError("A collection with this base path already exists");
        }

        await assertOwnPages([input.singleTemplatePageId, input.archiveTemplatePageId], clientGuid);
        await assertNoStaticPage(basePath, clientGuid);

        const created = await collectionRepository.create({
            clientGuid,
            name: input.name,
            namePlural: input.namePlural,
            slug,
            basePath,
            categoryBasePath: input.categoryBasePath
                ? slugify(input.categoryBasePath)
                : "category",
            hasCategories: input.hasCategories ?? true,
            fields: input.fields ?? [],
            singleTemplatePageId: input.singleTemplatePageId ?? null,
            archiveTemplatePageId: input.archiveTemplatePageId ?? null,
        });

        if (!created) {
            throw new ConflictError("Collection already exists");
        }

        logger.info({ clientGuid, collectionId: created.id, slug }, "Collection created");
        return toCollectionResponse(created, 0);
    },

    updateCollection: async (
        id: string,
        input: UpdateCollectionInput,
        clientGuid: string
    ) => {
        const existing = await collectionRepository.getById(id, clientGuid);
        if (!existing) {
            throw new NotFoundError("Collection not found");
        }

        await assertOwnPages([input.singleTemplatePageId, input.archiveTemplatePageId], clientGuid);

        const patch: Record<string, unknown> = {};
        if (input.name !== undefined) patch.name = input.name;
        if (input.namePlural !== undefined) patch.namePlural = input.namePlural;
        if (input.hasCategories !== undefined) patch.hasCategories = input.hasCategories;
        if (input.fields !== undefined) patch.fields = input.fields;
        if (input.singleTemplatePageId !== undefined)
            patch.singleTemplatePageId = input.singleTemplatePageId;
        if (input.archiveTemplatePageId !== undefined)
            patch.archiveTemplatePageId = input.archiveTemplatePageId;
        if (input.categoryBasePath !== undefined)
            patch.categoryBasePath = slugify(input.categoryBasePath) || "category";

        if (input.basePath !== undefined) {
            const basePath = slugify(input.basePath);
            if (!basePath || RESERVED_BASE_PATHS.has(basePath)) {
                throw new BadRequestError("Invalid base path");
            }
            if (basePath !== existing.basePath) {
                const taken = await collectionRepository.getByBasePath(basePath, clientGuid);
                if (taken) {
                    throw new ConflictError("A collection with this base path already exists");
                }
                await assertNoStaticPage(basePath, clientGuid);
            }
            patch.basePath = basePath;
        }

        const updated = await collectionRepository.update(id, clientGuid, patch);
        if (!updated) {
            throw new NotFoundError("Collection not found");
        }

        const entryCount = await entryRepository.countByCollection(id, clientGuid);
        logger.info({ clientGuid, collectionId: id }, "Collection updated");
        return toCollectionResponse(updated, entryCount);
    },

    deleteCollection: async (id: string, clientGuid: string) => {
        const existing = await collectionRepository.getById(id, clientGuid);
        if (!existing) {
            throw new NotFoundError("Collection not found");
        }

        const entryCount = await entryRepository.countByCollection(id, clientGuid);
        if (entryCount > 0) {
            throw new ConflictError(
                "Delete or move this collection's entries before deleting the collection"
            );
        }

        const categories = await categoryRepository.list(clientGuid, id);
        if (categories.some((c) => c.collectionId === id)) {
            throw new ConflictError(
                "Delete this collection's categories before deleting the collection"
            );
        }

        await collectionRepository.delete(id, clientGuid);
        logger.info({ clientGuid, collectionId: id }, "Collection deleted");
    },
};
