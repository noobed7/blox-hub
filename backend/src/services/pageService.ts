import { commentRepository } from "@/repository/commentRepository";
import { BadRequestError, ConflictError, InternalServerError, NotFoundError } from "../lib/errors"
import { logger } from "../lib/logger"
import { pageRepository } from "../repository/pageRepository";
import { CreatePageInput, UpdatePageInput } from "../types/page";
import { PAGE_STATUS } from "@/constants/pageStatus";
import { isUuid, slugify } from "../utils/helpers";
import { withTransaction } from "../db";
import { sharedBlockService } from "./sharedBlockService";
import { settingsService } from "./settingsService";
import { toPublicPageDetail, toPublicPageSummaryList } from "../mappers/pageMappers";

export const pageService = {
    createPage: async (page: CreatePageInput, clientGuid: string) => {
        const now = new Date();
        const slug = slugify(page.title);

        if (!slug) {
            throw new BadRequestError('Page title does not produce a valid slug');
        }

        const pair = await withTransaction(async (tx) => {
            // The address comes from the title. Saving over an existing one would replace that page.
            const taken = await pageRepository.getBySlugAll(slug, clientGuid, tx);
            if (taken.draft || taken.published) {
                throw new ConflictError(`A page with the address "/${slug}" already exists. Choose a different title.`);
            }
            const publish = page.status === PAGE_STATUS.PUBLISHED;
            await settingsService.savePageDesign(
                { update: page.designUpdate, publish, seen: page.publishPending?.design }, clientGuid, tx);
            const { content, publishedContent, sharedVersions } = await sharedBlockService.prepareContentForSave(
                page.content, page.sharedUpdates, clientGuid, tx,
                publish ? { seen: page.publishPending?.shared } : undefined);
            const baseFields = {
                title: page.title,
                description: page.description ?? null,
                category: page.category ?? null,
                content,
                slug,
                clientGuid,
                editedOn: now,
            };

            await pageRepository.insertBatch([
                { ...baseFields, status: PAGE_STATUS.DRAFT, publishedOn: null },
            ], tx);

            const draft = await pageRepository.getDraftBySlug(slug, clientGuid, tx);
            if (!draft) {
                throw new InternalServerError('Draft creation failed unexpectedly');
            }

            if (page.status !== PAGE_STATUS.PUBLISHED) {
                return { draft: { ...draft, sharedVersions }, published: null };
            }

            const published = await pageRepository.savePublished({
                ...baseFields,
                content: publishedContent,
                publishedOn: now,
            }, tx);

            return { draft: { ...draft, sharedVersions }, published };
        });

        logger.info({ clientGuid, slug, status: page.status }, 'Page created');
        return pair;
    },

    getPageById: async (id: string, clientGuid: string) => {
        const page = await pageRepository.getById(id, clientGuid);

        if (!page) {
            logger.warn({ clientGuid, id }, 'Page not found by id');
            throw new NotFoundError('Page not found');
        }

        logger.info({ clientGuid, pageId: page.id }, 'Page retrieved by id');
        // The editor sees linked blocks at their current shared version.
        const { content, sharedVersions } = await sharedBlockService.resolveForEditor(page.content, clientGuid);
        return { ...page, content, sharedVersions };
    },

    updatePage: async (id: string, data: UpdatePageInput, clientGuid: string) => {
        const now = new Date();

        const pair = await withTransaction(async (tx) => {
            const currentPage = await pageRepository.getById(id, clientGuid, tx);
            if (!currentPage) {
                throw new NotFoundError('Page not found');
            }

            const { slug } = currentPage;
            const existing = await pageRepository.getBySlugAll(slug, clientGuid, tx);

            if (!existing.draft) {
                throw new InternalServerError('Page is in an inconsistent state: draft record missing');
            }

            const publish = data.status === PAGE_STATUS.PUBLISHED;
            await settingsService.savePageDesign(
                { update: data.designUpdate, publish, seen: data.publishPending?.design }, clientGuid, tx);
            const { content, publishedContent, sharedVersions } = await sharedBlockService.prepareContentForSave(
                data.content,
                data.sharedUpdates,
                clientGuid,
                tx,
                publish ? { seen: data.publishPending?.shared } : undefined
            );

            const sharedFields = {
                title: data.title,
                description: data.description ?? null,
                content,
                editedOn: now,
                ...(data.category !== undefined ? { category: data.category } : {}),
            };

            if (data.status === PAGE_STATUS.PUBLISHED) {
                const [draft, published] = await Promise.all([
                    pageRepository.updateDraft(slug, clientGuid, sharedFields, tx),
                    pageRepository.savePublished({
                        ...sharedFields,
                        content: publishedContent,
                        slug,
                        clientGuid,
                        publishedOn: existing.published?.publishedOn ?? now,
                    }, tx),
                ]);

                if (!draft) {
                    throw new InternalServerError('Page update failed unexpectedly');
                }

                return { draft: { ...draft, sharedVersions }, published };
            } else {
                const draft = await pageRepository.updateDraft(slug, clientGuid, sharedFields, tx);

                if (!draft) {
                    throw new InternalServerError('Draft update failed unexpectedly');
                }

                return { draft: { ...draft, sharedVersions }, published: existing.published };
            }
        });

        logger.info({ clientGuid, status: data.status }, 'Page updated');
        return pair;
    },

    listPages: async (clientGuid: string, page: number, limit: number) => {
        const offset = (page - 1) * limit;
        const listed = await pageRepository.list(clientGuid, limit, offset);
        const { total } = listed;
        // Previews in the copy-block dialog must show the current shared version.
        const rows = await sharedBlockService.resolveManyForEditor(listed.rows, clientGuid);

        logger.info({ clientGuid, count: rows.length, page, limit }, 'Pages listed');
        return {
            pages: rows,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
        };
    },
    listPublicPages: async (clientGuid: string, category?: string) => {
        const rows = await pageRepository.listPublic(clientGuid, category);
        logger.info({ clientGuid, category, count: rows.length }, 'Public pages listed');
        return toPublicPageSummaryList(rows);
    },

    getPublicPage: async (slug: string, clientGuid: string) => {
        const page = await pageRepository.getPublicBySlug(slug, clientGuid);

        if (!page) {
            logger.warn({ clientGuid, slug }, 'Public page not found');
            throw new NotFoundError('Page not found');
        }

        logger.info({ clientGuid, slug }, 'Public page retrieved');
        const resolved = await sharedBlockService.resolveContent(page.content, clientGuid);
        return toPublicPageDetail({ ...page, content: resolved });
    },

    deletePage: async (slugOrId: string, clientGuid: string) => {
        const deleted = await withTransaction(async (tx) => {
            let slug: string;

            if (isUuid(slugOrId)) {
                const page = await pageRepository.getById(slugOrId, clientGuid, tx);
                if (!page) throw new NotFoundError('Page not found');
                slug = page.slug;
            } else {
                slug = slugOrId;
            }

            const doomed = await pageRepository.getBySlugAll(slug, clientGuid, tx);
            const doomedIds = [doomed.draft?.id, doomed.published?.id].filter((id): id is string => !!id);
            if (doomedIds.length) await commentRepository.moveEntryComments(doomedIds, clientGuid, tx);

            const pages = await pageRepository.deleteBySlug(slug, clientGuid, tx);
            if (!pages.length) throw new NotFoundError('Page not found');
            return pages;
        });

        logger.info({ clientGuid, slugOrId }, 'Page pair deleted');
        return deleted;
    },
}
