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
    LEGACY_RECIPE_FIELD_KEYS,
    RECIPE_FIELD,
    recipeDetailsProps,
    HOME_SLUG,
    RECIPE_COLLECTION,
    RECIPE_FIELDS,
    aboutLayout,
    archiveLayout,
    contactsLayout,
    entryLayout,
    homeLayout,
    type StyledBlocks,
} from "@/lib/recipe-blog-layouts";
import type { BlogComponent } from "@/render/types";
import type { Component } from "@/types/page";
import type { CollectionField } from "@/types/collection";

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
 * Template pages stay drafts so they are not publicly reachable by slug;
 * regular pages are published.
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

export const STANDARD_LIST_SLUG = "standard-recipe-list";
export const STANDARD_SINGLE_SLUG = "standard-recipe-page";

export interface StandardRecipePagesResult {
    collection: { id: string; action: SetupAction };
    pages: { slug: string; title: string; action: SetupAction }[];
    /** Block types copied from the home page so the look matches. */
    reused: string[];
    /** Whether the recipe field was added / old per-field definitions removed. */
    fields: { action: SetupAction; added: string[]; removed: string[] };
    /** Single-recipe template rows that now use the recipe-details block. */
    upgradedTemplates: number;
}

const LEGACY_BOUND_KEYS = new Set(["ingredients", "body"]);
const LEGACY_BOUND_TYPES = new Set(["ingredients-list", "text-block"]);

const isLegacyRecipeBlock = (c: BlogComponent): boolean => {
    if (!LEGACY_BOUND_TYPES.has(c.type)) return false;
    const binding = (c.props as { binding?: { mode?: string; fields?: Record<string, unknown> } } | undefined)
        ?.binding;
    if (binding?.mode !== "field" || !binding.fields) return false;
    return Object.values(binding.fields).some((v) => typeof v === "string" && LEGACY_BOUND_KEYS.has(v));
};

/**
 * Replaces blocks field-bound to ingredients/body with ONE recipe-details block
 * at the position of the first of them (also inside two-column layouts). Pure:
 * returns null when nothing needs changing (already upgraded or no legacy
 * blocks), so repeated runs are no-ops.
 */
export const upgradeRecipeBlocks = (content: unknown): BlogComponent[] | null => {
    if (!Array.isArray(content)) return null;
    const hasDetails = (list: unknown): boolean =>
        Array.isArray(list) &&
        (list as BlogComponent[]).some((c) => {
            if (!c || typeof c !== "object") return false;
            if (c.type === "recipe-details") return true;
            const p = c.props as Record<string, unknown> | undefined;
            return hasDetails(p?.leftContent) || hasDetails(p?.rightContent);
        });
    if (hasDetails(content)) return null;

    let replaced = false;
    const convert = (list: BlogComponent[]): BlogComponent[] => {
        const out: BlogComponent[] = [];
        for (const c of list) {
            if (c && typeof c === "object" && isLegacyRecipeBlock(c)) {
                if (!replaced) {
                    replaced = true;
                    out.push({ id: "recipe", type: "recipe-details", props: recipeDetailsProps(), order: 0 });
                }
                continue;
            }
            const p = c?.props as Record<string, unknown> | undefined;
            if (p && (Array.isArray(p.leftContent) || Array.isArray(p.rightContent))) {
                out.push({
                    ...c,
                    props: {
                        ...p,
                        ...(Array.isArray(p.leftContent) ? { leftContent: convert(p.leftContent as BlogComponent[]) } : {}),
                        ...(Array.isArray(p.rightContent) ? { rightContent: convert(p.rightContent as BlogComponent[]) } : {}),
                    },
                });
                continue;
            }
            out.push(c);
        }
        return out.map((c, order) => ({ ...c, order }));
    };
    const next = convert(content as BlogComponent[]);
    return replaced ? next : null;
};

/** Adds the recipe field and drops only the legacy definitions; custom fields stay. */
export const upgradeRecipeFields = (
    fields: CollectionField[]
): { fields: CollectionField[]; added: string[]; removed: string[] } => {
    const legacy = new Set<string>(LEGACY_RECIPE_FIELD_KEYS);
    const removed = fields.filter((f) => legacy.has(f.key)).map((f) => f.key);
    const kept = fields.filter((f) => !legacy.has(f.key));
    const added: string[] = [];
    if (!kept.some((f) => f.key === RECIPE_FIELD.key)) {
        kept.push({ ...RECIPE_FIELD });
        added.push(RECIPE_FIELD.key);
    }
    return { fields: kept, added, removed };
};

const STYLED_TYPES = ["header", "footer", "announcement-bar", "newsletter"] as const;

/** Picks the styled header/footer/announcement/newsletter blocks off a page. */
const liftStyledBlocks = (content: unknown): StyledBlocks => {
    const found: StyledBlocks = {};
    const walk = (list: unknown) => {
        if (!Array.isArray(list)) return;
        for (const c of list as BlogComponent[]) {
            if (!c || typeof c !== "object") continue;
            const type = c.type as (typeof STYLED_TYPES)[number];
            if ((STYLED_TYPES as readonly string[]).includes(type) && !found[type]) {
                found[type] = JSON.parse(JSON.stringify(c)) as BlogComponent;
            }
            const p = c.props as Record<string, unknown> | undefined;
            walk(p?.leftContent);
            walk(p?.rightContent);
        }
    };
    walk(content);
    return found;
};

export const recipeBlogSetupService = {
    /**
     * Explicit repair: creates NEW list and single-recipe template pages (draft
     * only, fixed slugs) and assigns them to the recipe collection. Existing
     * pages are never edited or deleted; pressing it again reuses the pages it
     * made before, so no duplicates appear.
     */
    useStandardPages: async (
        clientGuid: string,
        collectionId?: string
    ): Promise<StandardRecipePagesResult> => {
        const result = await withTransaction(async (tx) => {
            const collection = await tx.query.collectionsTable.findFirst({
                where: and(
                    eq(collectionsTable.clientGuid, clientGuid),
                    collectionId
                        ? eq(collectionsTable.id, collectionId)
                        : eq(collectionsTable.slug, RECIPE_COLLECTION.slug)
                ),
            });
            if (!collection) {
                throw new ConflictError("No recipe collection found. Set up the recipe blog first.");
            }

            const settingsRow = await tx.query.settingsTable.findFirst({
                where: eq(settingsTable.clientGuid, clientGuid),
            });
            const currentTitle = settingsRow?.siteTitle?.trim();
            const siteTitle =
                currentTitle && currentTitle !== "My Blog" ? currentTitle : collection.namePlural;

            const homeSlug = settingsRow?.homeSlug?.trim() || HOME_SLUG;
            const home = await pageRepository.getBySlugAll(homeSlug, clientGuid, tx);
            const homePage = home.draft ?? home.published;
            const styled = liftStyledBlocks(homePage?.content);

            const list = await ensurePage(tx, clientGuid, {
                slug: STANDARD_LIST_SLUG,
                title: "Рецепти - списък (стандартна)",
                content: archiveLayout(siteTitle, styled),
                publish: false,
            });
            const single = await ensurePage(tx, clientGuid, {
                slug: STANDARD_SINGLE_SLUG,
                title: "Рецепта - страница (стандартна)",
                content: entryLayout(siteTitle, styled),
                publish: false,
            });

            // Upgrade the field definitions (entry data is never touched).
            const fieldUpgrade = upgradeRecipeFields((collection.fields ?? []) as CollectionField[]);
            let fieldsAction: SetupAction = "existing";
            if (fieldUpgrade.added.length || fieldUpgrade.removed.length) {
                await tx
                    .update(collectionsTable)
                    .set({ fields: fieldUpgrade.fields, updatedAt: new Date() })
                    .where(eq(collectionsTable.id, collection.id));
                fieldsAction = "updated";
            }

            // Upgrade the single-recipe template(s): the one assigned before this
            // run and the standard one. A page can exist as a draft row and a
            // published row (same slug); the live site reads the assigned row,
            // so every row of that slug is upgraded to keep them in step.
            const upgradeTargets = new Set<string>([single.id]);
            if (collection.singleTemplatePageId) upgradeTargets.add(collection.singleTemplatePageId);
            let upgradedTemplates = 0;
            const doneIds = new Set<string>();
            for (const id of upgradeTargets) {
                const page = await pageRepository.getById(id, clientGuid, tx);
                if (!page) continue;
                const rows = await tx.query.pagesTable.findMany({
                    where: and(eq(pagesTable.clientGuid, clientGuid), eq(pagesTable.slug, page.slug)),
                });
                for (const row of rows) {
                    if (doneIds.has(row.id)) continue;
                    doneIds.add(row.id);
                    const next = upgradeRecipeBlocks(row.content);
                    if (!next) continue;
                    await tx
                        .update(pagesTable)
                        .set({ content: next as unknown as Component[], editedOn: new Date() })
                        .where(eq(pagesTable.id, row.id));
                    upgradedTemplates++;
                }
            }

            let action: SetupAction = fieldsAction === "updated" ? "updated" : "existing";
            if (
                collection.archiveTemplatePageId !== list.id ||
                collection.singleTemplatePageId !== single.id
            ) {
                await tx
                    .update(collectionsTable)
                    .set({
                        archiveTemplatePageId: list.id,
                        singleTemplatePageId: single.id,
                        updatedAt: new Date(),
                    })
                    .where(eq(collectionsTable.id, collection.id));
                action = "updated";
            }

            return {
                collection: { id: collection.id, action },
                pages: [
                    { slug: STANDARD_LIST_SLUG, title: "Рецепти - списък (стандартна)", action: list.action },
                    { slug: STANDARD_SINGLE_SLUG, title: "Рецепта - страница (стандартна)", action: single.action },
                ],
                reused: Object.keys(styled),
                fields: { action: fieldsAction, added: fieldUpgrade.added, removed: fieldUpgrade.removed },
                upgradedTemplates,
            } satisfies StandardRecipePagesResult;
        });
        logger.info({ clientGuid, collection: result.collection }, "Standard recipe pages assigned");
        return result;
    },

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
                      publish: false,
                  })
                : null;
            const singlePage = needsSingle
                ? await ensurePage(tx, clientGuid, {
                      slug: SINGLE_TEMPLATE_SLUG,
                      title: "Рецепта (страница)",
                      content: entryLayout(siteTitle),
                      publish: false,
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
