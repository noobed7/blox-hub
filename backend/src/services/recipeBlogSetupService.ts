import { and, eq } from "drizzle-orm";
import { collectionsTable, pagesTable, settingsTable } from "@/db/index";
import { withTransaction, type DbOrTx } from "@/db";
import { PAGE_STATUS } from "@/constants/pageStatus";
import { pageRepository } from "@/repository/pageRepository";
import { logger } from "@/lib/logger";
import { ConflictError } from "@/lib/errors";
import {
    ABOUT_SLUG,
    CONTACTS_SLUG,
    HOME_SLUG,
    RECIPE_COLLECTION,
    RECIPE_FIELDS,
    aboutLayout,
    archiveLayout,
    contactsLayout,
    entryLayout,
    homeLayout,
} from "@/lib/recipe-blog-layouts";
import type { BlogComponent } from "@/render/types";
import type { Component } from "@/types/page";

export type SetupAction = "created" | "existing" | "updated" | "skipped";

export interface RecipeBlogSetupResult {
    collection: { id: string; action: SetupAction };
    pages: { slug: string; title: string; action: SetupAction }[];
    homeSlug: { value: string | null; action: SetupAction };
}

const ARCHIVE_TEMPLATE_SLUG = "recipe-archive";
const SINGLE_TEMPLATE_SLUG = "recipe-single";

/**
 * Returns the id of the page with this slug, creating it only when neither a
 * draft nor a published copy exists. Existing pages are never modified.
 * Templates are published too (visitors see only published templates); they
 * are not reachable by their own slug.
 */
const ensurePage = async (
    tx: DbOrTx,
    clientGuid: string,
    spec: {
        slug: string;
        title: string;
        description?: string;
        content: BlogComponent[];
        publish: boolean;
    }
): Promise<{ id: string; action: SetupAction }> => {
    const existing = await pageRepository.getBySlugAll(spec.slug, clientGuid, tx);
    const current = existing.draft ?? existing.published;
    if (current) return { id: current.id, action: "existing" };

    const now = new Date();
    const base = {
        clientGuid,
        slug: spec.slug,
        title: spec.title,
        description: spec.description ?? null,
        category: null,
        content: spec.content as unknown as Component[],
        theme: null,
        editedOn: now,
    };
    const [draft] = await pageRepository.insertBatch(
        [{ ...base, status: PAGE_STATUS.DRAFT, publishedOn: null }],
        tx
    );
    if (spec.publish) {
        await pageRepository.savePublished({ ...base, publishedOn: now }, tx);
    }
    return { id: draft.id, action: "created" };
};

export const recipeBlogSetupService = {
    /**
     * Explicit repair: creates NEW list and single-recipe template pages (draft
     * only, fixed slugs) and assigns them to the recipe collection. Existing
     * pages are never edited or deleted; pressing it again reuses the pages it
     * made before, so no duplicates appear.
     */
    /**
     * Idempotent: creates whatever is missing for a Bulgarian recipe blog and
     * leaves everything that already exists untouched (except filling empty
     * template slots on an existing recipe collection and an unset home slug).
     */
    setup: async (clientGuid: string): Promise<RecipeBlogSetupResult> => {
        const result = await withTransaction(async (tx) => {
            const settingsRow = await tx.query.settingsTable.findFirst({
                where: eq(settingsTable.clientGuid, clientGuid),
            });
            const currentTitle = settingsRow?.siteTitle?.trim();
            const siteTitle =
                currentTitle && currentTitle !== "My Blog" ? currentTitle : "Моят готварски блог";

            const pages: RecipeBlogSetupResult["pages"] = [];
            const track = (slug: string, title: string, r: { action: SetupAction }) =>
                pages.push({ slug, title, action: r.action });

            // --- collection ---
            const existingCollection = await tx.query.collectionsTable.findFirst({
                where: and(
                    eq(collectionsTable.clientGuid, clientGuid),
                    eq(collectionsTable.slug, RECIPE_COLLECTION.slug)
                ),
            });

            if (!existingCollection) {
                const pathTaken = await tx.query.collectionsTable.findFirst({
                    where: and(
                        eq(collectionsTable.clientGuid, clientGuid),
                        eq(collectionsTable.basePath, RECIPE_COLLECTION.basePath)
                    ),
                });
                if (pathTaken) {
                    throw new ConflictError(
                        `The path "/${RECIPE_COLLECTION.basePath}" is already used by another collection`
                    );
                }
                const pageUsingPath = await pageRepository.getPublicBySlug(
                    RECIPE_COLLECTION.basePath,
                    clientGuid,
                    tx
                );
                if (pageUsingPath) {
                    throw new ConflictError(
                        `A page already uses the path "/${RECIPE_COLLECTION.basePath}"`
                    );
                }
            }

            const needsArchive = !existingCollection?.archiveTemplatePageId;
            const needsSingle = !existingCollection?.singleTemplatePageId;

            const archivePage = needsArchive
                ? await ensurePage(tx, clientGuid, {
                      slug: ARCHIVE_TEMPLATE_SLUG,
                      title: "Рецепти (списък)",
                      content: archiveLayout(siteTitle),
                      publish: true,
                  })
                : null;
            const singlePage = needsSingle
                ? await ensurePage(tx, clientGuid, {
                      slug: SINGLE_TEMPLATE_SLUG,
                      title: "Рецепта (страница)",
                      content: entryLayout(siteTitle),
                      publish: true,
                  })
                : null;
            if (archivePage) track(ARCHIVE_TEMPLATE_SLUG, "Рецепти (списък)", archivePage);
            if (singlePage) track(SINGLE_TEMPLATE_SLUG, "Рецепта (страница)", singlePage);

            let collectionId: string;
            let collectionAction: SetupAction;
            if (!existingCollection) {
                const [created] = await tx
                    .insert(collectionsTable)
                    .values({
                        clientGuid,
                        name: RECIPE_COLLECTION.name,
                        namePlural: RECIPE_COLLECTION.namePlural,
                        slug: RECIPE_COLLECTION.slug,
                        basePath: RECIPE_COLLECTION.basePath,
                        categoryBasePath: RECIPE_COLLECTION.categoryBasePath,
                        hasCategories: true,
                        fields: RECIPE_FIELDS,
                        archiveTemplatePageId: archivePage?.id ?? null,
                        singleTemplatePageId: singlePage?.id ?? null,
                    })
                    .returning({ id: collectionsTable.id });
                collectionId = created.id;
                collectionAction = "created";
            } else {
                collectionId = existingCollection.id;
                collectionAction = "existing";
                if (archivePage || singlePage) {
                    await tx
                        .update(collectionsTable)
                        .set({
                            ...(archivePage ? { archiveTemplatePageId: archivePage.id } : {}),
                            ...(singlePage ? { singleTemplatePageId: singlePage.id } : {}),
                            updatedAt: new Date(),
                        })
                        .where(eq(collectionsTable.id, collectionId));
                    collectionAction = "updated";
                }
            }

            // --- static pages ---
            const home = await ensurePage(tx, clientGuid, {
                slug: HOME_SLUG,
                title: "Начало",
                content: homeLayout(siteTitle),
                publish: true,
            });
            track(HOME_SLUG, "Начало", home);

            const about = await ensurePage(tx, clientGuid, {
                slug: ABOUT_SLUG,
                title: "За мен",
                content: aboutLayout(siteTitle),
                publish: true,
            });
            track(ABOUT_SLUG, "За мен", about);

            const contacts = await ensurePage(tx, clientGuid, {
                slug: CONTACTS_SLUG,
                title: "Контакти",
                content: contactsLayout(siteTitle),
                publish: true,
            });
            track(CONTACTS_SLUG, "Контакти", contacts);

            // --- settings: only fill an unset home slug (and, for a brand-new
            // settings row, the Bulgarian language/timezone) ---
            let homeSlug: RecipeBlogSetupResult["homeSlug"];
            const currentHome = settingsRow?.homeSlug?.trim() || null;
            if (currentHome) {
                homeSlug = { value: currentHome, action: "existing" };
            } else if (settingsRow) {
                await tx
                    .update(settingsTable)
                    .set({ homeSlug: HOME_SLUG, updatedAt: new Date() })
                    .where(eq(settingsTable.clientGuid, clientGuid));
                homeSlug = { value: HOME_SLUG, action: "updated" };
            } else {
                await tx
                    .insert(settingsTable)
                    .values({
                        clientGuid,
                        siteTitle,
                        tagline: "Здравословни рецепти за всеки ден",
                        homeSlug: HOME_SLUG,
                        language: "bg",
                        timezone: "Europe/Sofia",
                    })
                    .onConflictDoNothing();
                homeSlug = { value: HOME_SLUG, action: "created" };
            }

            return {
                collection: { id: collectionId, action: collectionAction },
                pages,
                homeSlug,
            } satisfies RecipeBlogSetupResult;
        });

        logger.info(
            { clientGuid, collection: result.collection, pages: result.pages.length },
            "Recipe blog set up"
        );
        return result;
    },
};
