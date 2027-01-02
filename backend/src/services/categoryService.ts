import { categoryRepository } from "@/repository/categoryRepository";
import { collectionRepository } from "@/repository/collectionRepository";
import { entryRepository } from "@/repository/entryRepository";
import { toCategoryResponse } from "@/mappers/collectionMappers";
import { CreateCategoryInput, UpdateCategoryInput } from "@/types/collection";
import { BadRequestError, ConflictError, NotFoundError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { slugify } from "@/utils/helpers";

export const categoryService = {
    listCategories: async (clientGuid: string, collectionId?: string | null) => {
        const rows = await categoryRepository.list(clientGuid, collectionId);
        logger.info({ clientGuid, count: rows.length }, "Categories listed");
        return rows.map(toCategoryResponse);
    },

    listPublicCategories: async (clientGuid: string, collectionSlug?: string) => {
        let collectionId: string | undefined;
        if (collectionSlug) {
            const collection = await collectionRepository.getBySlug(collectionSlug, clientGuid);
            if (!collection) {
                throw new NotFoundError("Collection not found");
            }
            collectionId = collection.id;
        }
        const rows = await categoryRepository.list(clientGuid, collectionId);
        return rows.map(toCategoryResponse);
    },

    getCategory: async (id: string, clientGuid: string) => {
        const row = await categoryRepository.getById(id, clientGuid);
        if (!row) {
            throw new NotFoundError("Category not found");
        }
        return toCategoryResponse(row);
    },

    createCategory: async (input: CreateCategoryInput, clientGuid: string) => {
        const slug = slugify(input.name);
        if (!slug) {
            throw new BadRequestError("Category name does not produce a valid slug");
        }

        const collectionId = input.collectionId ?? null;
        if (collectionId && !(await collectionRepository.getById(collectionId, clientGuid))) {
            throw new BadRequestError("Collection not found");
        }
        const existing = await categoryRepository.getBySlug(slug, clientGuid, collectionId);
        if (existing) {
            throw new ConflictError("A category with this name already exists");
        }

        const created = await categoryRepository.create({
            clientGuid,
            collectionId,
            name: input.name,
            slug,
            description: input.description ?? null,
            image: input.image ?? null,
        });

        logger.info({ clientGuid, categoryId: created.id, slug }, "Category created");
        return toCategoryResponse(created);
    },

    updateCategory: async (
        id: string,
        input: UpdateCategoryInput,
        clientGuid: string
    ) => {
        const existing = await categoryRepository.getById(id, clientGuid);
        if (!existing) {
            throw new NotFoundError("Category not found");
        }

        const patch: Record<string, unknown> = {};
        if (input.description !== undefined) patch.description = input.description;
        if (input.image !== undefined) patch.image = input.image;

        const collectionId =
            input.collectionId !== undefined ? input.collectionId : existing.collectionId;
        const moved = collectionId !== existing.collectionId;
        if (moved && collectionId) {
            if (!(await collectionRepository.getById(collectionId, clientGuid))) {
                throw new BadRequestError("Collection not found");
            }
            // Saving such an entry later would be refused, so don't strand it.
            if (await entryRepository.hasCategoryOutside(id, collectionId, clientGuid)) {
                throw new ConflictError(
                    "Entries of another collection use this category. Remove it from them first."
                );
            }
        }
        if (moved) patch.collectionId = collectionId;

        let slug = existing.slug;
        if (input.name !== undefined) {
            slug = slugify(input.name);
            if (!slug) {
                throw new BadRequestError("Category name does not produce a valid slug");
            }
            patch.name = input.name;
            patch.slug = slug;
        }
        if (moved || slug !== existing.slug) {
            const taken = await categoryRepository.getBySlug(slug, clientGuid, collectionId);
            if (taken) {
                throw new ConflictError("A category with this name already exists");
            }
        }

        const updated = await categoryRepository.update(id, clientGuid, patch);
        if (!updated) {
            throw new NotFoundError("Category not found");
        }

        logger.info({ clientGuid, categoryId: id }, "Category updated");
        return toCategoryResponse(updated);
    },

    deleteCategory: async (id: string, clientGuid: string) => {
        const deleted = await categoryRepository.delete(id, clientGuid);
        if (!deleted) {
            throw new NotFoundError("Category not found");
        }
        logger.info({ clientGuid, categoryId: id }, "Category deleted");
    },
};
