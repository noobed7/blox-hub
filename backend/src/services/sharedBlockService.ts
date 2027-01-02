import { z } from "zod";
import { withTransaction, type DbOrTx } from "../db";
import { BadRequestError, ConflictError, NotFoundError } from "../lib/errors";
import { logger } from "../lib/logger";
import { sameJson } from "../lib/same-json";
import { applySharedBlocks, collectSharedIds, detachSharedBlock, type SharedBlockContent } from "../lib/shared-blocks";
import { PAGE_STATUS } from "@/constants/pageStatus";
import { pageRepository } from "../repository/pageRepository";
import { savedTemplateRepository } from "../repository/savedTemplateRepository";
import { sharedBlockRepository } from "../repository/sharedBlockRepository";
import { blockParts, stylesError } from "../render/style";
import { componentTypeSchema, type Component, type SharedUpdateInput } from "../types/page";

const checkStyles = (type: string, props: Record<string, unknown> | undefined) => {
    const message = stylesError(blockParts(type), props?.styles);
    if (message) throw new BadRequestError(message);
};

export const createSharedBlockSchema = z.object({
    name: z.string().trim().min(1).max(255),
    type: componentTypeSchema,
    props: z.record(z.string(), z.unknown()),
});

export const updateSharedBlockSchema = z
    .object({
        name: z.string().trim().min(1).max(255).optional(),
        props: z.record(z.string(), z.unknown()).optional(),
        baseUpdatedAt: z.string().min(1).optional(),
    })
    .refine((v) => v.name !== undefined || v.props !== undefined);

type SharedRow = Awaited<ReturnType<typeof sharedBlockRepository.list>>[number];

const parseBase = (raw: string): Date => {
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) throw new BadRequestError("Invalid baseUpdatedAt");
    return d;
};

const STALE_MESSAGE =
    "This shared block was changed somewhere else after you opened it. Reload the page to see the latest version, then redo your change.";

/** What the editor and previews see: the unpublished changes if there are any. */
const pendingProps = (r: SharedRow) => r.draftProps ?? r.props;

/** `pending` is false for anything visitors see. */
const toContentMap = (rows: SharedRow[], pending = false): Map<string, SharedBlockContent> =>
    new Map(rows.map((r) => [r.id, {
        type: r.type as Component["type"],
        props: pending ? pendingProps(r) : r.props,
        updatedAt: r.updatedAt,
    }]));

const versionsOf = (map: Map<string, SharedBlockContent>): Record<string, string> =>
    Object.fromEntries([...map].map(([id, c]) => [id, (c.updatedAt ?? new Date(0)).toISOString()]));

export const sharedBlockService = {
    /** All shared blocks of the tenant, each with the pages (by slug) that use it. */
    list: async (clientGuid: string) => {
        const [blocks, pageRows] = await Promise.all([
            sharedBlockRepository.list(clientGuid),
            sharedBlockRepository.listPagesWithSharedRefs(clientGuid),
        ]);

        type Usage = { id: string; slug: string; title: string; published: boolean };
        const usage = new Map<string, Map<string, Usage>>();
        for (const row of pageRows) {
            for (const sid of collectSharedIds(row.content)) {
                const bySlug = usage.get(sid) ?? new Map<string, Usage>();
                const prev = bySlug.get(row.slug);
                const isPublished = row.status === "published";
                bySlug.set(row.slug, {
                    // Prefer the draft row's id: that is the one the admin opens.
                    id: prev && row.status !== "draft" ? prev.id : row.id,
                    slug: row.slug,
                    title: row.title,
                    published: (prev?.published ?? false) || isPublished,
                });
                usage.set(sid, bySlug);
            }
        }

        return blocks.map((b) => ({
            id: b.id,
            name: b.name,
            type: b.type,
            props: pendingProps(b),
            pending: b.draftProps !== null,
            createdAt: b.createdAt,
            updatedAt: b.updatedAt,
            pages: [...(usage.get(b.id)?.values() ?? [])].sort((a, z2) => a.title.localeCompare(z2.title)),
        }));
    },

    create: async (input: z.infer<typeof createSharedBlockSchema>, clientGuid: string) => {
        if (input.type === "two-column-layout") {
            throw new BadRequestError("Layout blocks cannot be shared. Share the blocks inside it instead.");
        }
        checkStyles(input.type, input.props);
        const row = await sharedBlockRepository.insert({ clientGuid, ...input });
        logger.info({ clientGuid, sharedId: row.id }, "Shared block created");
        return { ...row, pending: false, pages: [] };
    },

    update: async (
        id: string,
        input: z.infer<typeof updateSharedBlockSchema>,
        clientGuid: string,
        tx?: DbOrTx
    ) => {
        const base = input.baseUpdatedAt ? parseBase(input.baseUpdatedAt) : undefined;
        if (input.props) {
            const [current] = await sharedBlockRepository.getByIds([id], clientGuid, tx);
            if (current?.draftProps) {
                throw new ConflictError(
                    "This shared block has unpublished changes from the builder. Publish or discard them first."
                );
            }
            if (current && input.props.styles) checkStyles(current.type, input.props);
        }
        const row = await sharedBlockRepository.update(
            id,
            clientGuid,
            { name: input.name, props: input.props },
            base,
            tx
        );
        if (!row) {
            const [exists] = await sharedBlockRepository.getByIds([id], clientGuid, tx);
            if (!exists) throw new NotFoundError("Shared block not found");
            throw new ConflictError(STALE_MESSAGE);
        }
        logger.info({ clientGuid, sharedId: id }, "Shared block updated");
        return row;
    },

    /** Stores a builder edit as unpublished changes (optimistically locked). */
    stage: async (u: SharedUpdateInput, clientGuid: string, tx: DbOrTx) => {
        const base = parseBase(u.baseUpdatedAt);
        const [current] = await sharedBlockRepository.getByIds([u.id], clientGuid, tx);
        if (!current) throw new NotFoundError("Shared block not found");
        checkStyles(current.type, u.props);
        const draftProps = sameJson(u.props, current.props) ? null : u.props;
        const row = await sharedBlockRepository.update(u.id, clientGuid, { draftProps }, base, tx);
        if (!row) throw new ConflictError(STALE_MESSAGE);
    },

    /**
     * Removes the shared block. Every page and template using it keeps its own
     * copy: what visitors see does not change, and drafts keep the unpublished
     * version the editor was showing.
     */
    delete: async (id: string, clientGuid: string) => {
        const pages = await withTransaction(async (tx) => {
            const [row] = await sharedBlockRepository.getByIds([id], clientGuid, tx);
            if (!row) throw new NotFoundError("Shared block not found");
            const live = toContentMap([row]).get(id)!;
            const pending = toContentMap([row], true).get(id)!;

            const used = (await sharedBlockRepository.listPagesWithSharedRefs(clientGuid, tx))
                .filter((p) => collectSharedIds(p.content).includes(id));
            for (const p of used) {
                const own = p.status === PAGE_STATUS.PUBLISHED ? live : pending;
                await pageRepository.setContent(p.id, clientGuid, detachSharedBlock(p.content!, id, own), tx);
            }
            for (const t of await savedTemplateRepository.list(clientGuid, tx)) {
                if (!collectSharedIds(t.components).includes(id)) continue;
                const components = detachSharedBlock(t.components, id, pending);
                await savedTemplateRepository.update(t.id, clientGuid, { components }, tx);
            }
            await sharedBlockRepository.delete(id, clientGuid, tx);
            return new Set(used.map((p) => p.slug)).size;
        });
        logger.info({ clientGuid, sharedId: id, pages }, "Shared block deleted");
        return { pages };
    },

    discardDraft: async (id: string, clientGuid: string) => {
        const row = await sharedBlockRepository.update(id, clientGuid, { draftProps: null }, undefined);
        if (!row) throw new NotFoundError("Shared block not found");
        logger.info({ clientGuid, sharedId: id }, "Shared block changes discarded");
    },

    /** Current content of the shared blocks referenced by `content` (tenant-scoped, one query). */
    loadContentMap: async (
        content: Component[] | null | undefined,
        clientGuid: string,
        tx?: DbOrTx,
        pending = false
    ): Promise<Map<string, SharedBlockContent>> => {
        const ids = collectSharedIds(content);
        if (!ids.length) return new Map();
        return toContentMap(await sharedBlockRepository.getByIds(ids, clientGuid, tx), pending);
    },

    /** Public rendering (previews pass `pending`): swaps linked blocks for their current shared version. */
    resolveContent: async <T extends Component>(
        content: T[] | null | undefined,
        clientGuid: string,
        tx?: DbOrTx,
        pending = false
    ): Promise<T[] | null> => {
        if (!content) return null;
        const map = await sharedBlockService.loadContentMap(content, clientGuid, tx, pending);
        return map.size ? applySharedBlocks(content, map) : content;
    },

    /**
     * Called inside a page save transaction. Validates that every referenced
     * sharedId belongs to the tenant, stores the shared edits the user made as
     * unpublished changes (optimistically locked) and, when publishing, makes
     * live the changes the user has made or seen. Snapshots are refreshed from
     * the database so a stale copy can never overwrite or outlive a newer version.
     * Returns the content for the draft row and for the published row.
     */
    prepareContentForSave: async (
        content: Component[],
        sharedUpdates: SharedUpdateInput[] | undefined,
        clientGuid: string,
        tx: DbOrTx,
        publish?: { seen?: Record<string, string> }
    ): Promise<{ content: Component[]; publishedContent: Component[]; sharedVersions: Record<string, string> }> => {
        const ids = collectSharedIds(content);
        if (ids.length) {
            const found = await sharedBlockRepository.getByIds(ids, clientGuid, tx);
            if (found.length !== ids.length) {
                throw new BadRequestError("This page uses a shared block that does not exist");
            }
        }
        for (const u of sharedUpdates ?? []) {
            if (!ids.includes(u.id)) {
                throw new BadRequestError("Shared update for a block that is not on this page");
            }
            await sharedBlockService.stage(u, clientGuid, tx);
        }
        if (!ids.length) return { content, publishedContent: content, sharedVersions: {} };

        let rows = await sharedBlockRepository.getByIds(ids, clientGuid, tx);
        if (publish) {
            const own = new Set(sharedUpdates?.map((u) => u.id));
            for (const row of rows) {
                if (!row.draftProps) continue;
                if (!own.has(row.id)) {
                    const seen = publish.seen?.[row.id];
                    if (!seen) continue;
                    if (parseBase(seen).getTime() !== row.updatedAt.getTime()) throw new ConflictError(STALE_MESSAGE);
                }
                const live = await sharedBlockRepository.update(
                    row.id, clientGuid, { props: row.draftProps, draftProps: null }, row.updatedAt, tx);
                if (!live) throw new ConflictError(STALE_MESSAGE);
            }
            rows = await sharedBlockRepository.getByIds(ids, clientGuid, tx);
        }
        const draftMap = toContentMap(rows, true);
        return {
            content: applySharedBlocks(content, draftMap),
            publishedContent: applySharedBlocks(content, toContentMap(rows)),
            sharedVersions: versionsOf(draftMap),
        };
    },

    /**
     * Admin read: content with linked blocks resolved to their current version,
     * plus the version (updatedAt) each one was read at, which the editor sends
     * back as `baseUpdatedAt` when the user edits a shared block.
     */
    resolveForEditor: async <T extends Component>(
        content: T[] | null | undefined,
        clientGuid: string
    ): Promise<{ content: T[] | null; sharedVersions: Record<string, string> }> => {
        if (!content) return { content: null, sharedVersions: {} };
        const map = await sharedBlockService.loadContentMap(content, clientGuid, undefined, true);
        return { content: map.size ? applySharedBlocks(content, map) : content, sharedVersions: versionsOf(map) };
    },

    /** Like resolveForEditor for many pages at once (one query for the whole list). */
    resolveManyForEditor: async <R extends { content: Component[] | null }>(
        rows: R[],
        clientGuid: string
    ): Promise<R[]> => {
        const ids = new Set(rows.flatMap((r) => collectSharedIds(r.content)));
        if (!ids.size) return rows;
        const map = toContentMap(await sharedBlockRepository.getByIds([...ids], clientGuid), true);
        return rows.map((r) => (r.content ? { ...r, content: applySharedBlocks(r.content, map) } : r));
    },
};
