import { ConflictError, NotFoundError } from "../lib/errors"
import { logger } from "../lib/logger"
import { pageRepository } from "../repository/pageRepository";
import { CreatePageInput, UpdatePageInput } from "../types/page";
import { isUuid, slugify } from "../utils/helpers";

export const pageService = {
    createPage: async (page: CreatePageInput, clientGuid: string) => {
        const now = new Date();
        const slug = slugify(page.title);

        const existing = await pageRepository.getBySlug(slug, clientGuid);
        if (existing) {
            throw new ConflictError('A page with the same slug already exists');
        }

        const newPage = await pageRepository.create({
            ...page,
            slug,
            clientGuid,
            editedOn: now,
            publishedOn: page.status === 'published' ? now : null,
        });
        logger.info({ clientGuid, pageId: newPage.id }, 'Page created');
        return newPage;
    },

    getPageById: async (id: string, clientGuid: string) => {
        const page = await pageRepository.getById(id, clientGuid);

        if (!page) {
            logger.warn({ clientGuid, id }, 'Page not found by id');
            throw new NotFoundError('Page not found');
        }

        logger.info({ clientGuid, pageId: page.id }, 'Page retrieved by id');
        return page;
    },

    getPageBySlug: async (slug: string, clientGuid: string) => {
        const page = await pageRepository.getBySlug(slug, clientGuid);

        if (!page) {
            logger.warn({ clientGuid, slug }, 'Page not found by slug');
            throw new NotFoundError('Page not found');
        }

        logger.info({ clientGuid, pageId: page.id, slug }, 'Page retrieved by slug');
        return page;
    },

    updatePage: async (page: UpdatePageInput, clientGuid: string) => {
        const currentPage = await pageRepository.getById(page.id, clientGuid);

        if (!currentPage) {
            logger.warn({ clientGuid, pageId: page.id }, 'Page not found for update');
            throw new NotFoundError();
        }

        const now = new Date();
        const isNewlyPublished = page.status === 'published' && currentPage.status !== 'published';

        const updatedPage = await pageRepository.update(page.id, clientGuid, {
            title: page.title,
            description: page.description ?? null,
            content: page.content,
            status: page.status,
            editedOn: now,
            ...(isNewlyPublished ? { publishedOn: now } : {}),
            ...(page.status === 'draft' ? { publishedOn: null } : {}),
        });

        if (!updatedPage) {
            logger.warn({ clientGuid, pageId: page.id }, 'Page update returned no result');
            throw new NotFoundError('Page not found');
        }

        logger.info({ clientGuid, pageId: page.id }, 'Page updated');
        return updatedPage;
    },

    listPages: async (clientGuid: string) => {
        const pages = await pageRepository.list(clientGuid);
        logger.info({ clientGuid, count: pages.length }, 'Pages listed');
        return pages;
    },

    deletePage: async (slugOrId: string, clientGuid: string) => {
        if (isUuid(slugOrId)) {
            const deleted = await pageRepository.delete(slugOrId, clientGuid);
            if (!deleted) throw new NotFoundError('Page not found');
            logger.info({ clientGuid, pageId: deleted.id }, 'Page deleted');
            return deleted;
        }

        const page = await pageRepository.getBySlug(slugOrId, clientGuid);
        if (!page) throw new NotFoundError('Page not found');

        const deleted = await pageRepository.delete(page.id, clientGuid);
        return deleted;
    }
}