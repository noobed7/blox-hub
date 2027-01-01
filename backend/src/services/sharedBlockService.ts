import { z } from "zod";
import type { DbOrTx } from "../db";
import { BadRequestError, ConflictError, NotFoundError } from "../lib/errors";
import { logger } from "../lib/logger";
import { applySharedBlocks, collectSharedIds, type SharedBlockContent } from "../lib/shared-blocks";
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

export const updateSharedBlockSchema = z.object({
    name: z.string().trim().min(1).max(255).optional(),
    props: z.record(z.string(), z.unknown()).optional(),
    baseUpdatedAt: z.string().min(1).optional(),
});

type SharedRow = Awaited<ReturnType<typeof sharedBlockRepository.list>>[number];

const parseBase = (raw: string): Date => {
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) throw new BadRequestError("Invalid baseUpdatedAt");
    return d;
};

const STALE_MESSAGE =
    "This shared block was changed somewhere else after you opened it. Reload the page to see the latest version, then redo your change.";

const toContentMap = (rows: SharedRow[]): Map<string, SharedBlockContent> =>
    new Map(rows.map((r) => [r.id, { type: r.type as Component["type"], props: r.props, updatedAt: r.updatedAt }]));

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
            props: b.props,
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
        return { ...row, pages: [] };
    },

    update: async (
        id: string,
        input: z.infer<typeof updateSharedBlockSchema>,
        clientGuid: string,
        tx?: DbOrTx
    ) => {
        const base = input.baseUpdatedAt ? parseBase(input.baseUpdatedAt) : undefined;
        if (input.props?.styles) {
            const [current] = await sharedBlockRepository.getByIds([id], clientGuid, tx);
            if (current) checkStyles(current.type, input.props);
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

    /** Current content of the shared blocks referenced by `content` (tenant-scoped, one query). */
    loadContentMap: async (
        content: Component[] | null | undefined,
        clientGuid: string,
        tx?: DbOrTx
    ): Promise<Map<string, SharedBlockContent>> => {
        const ids = collectSharedIds(content);
        if (!ids.length) return new Map();
        return toContentMap(await sharedBlockRepository.getByIds(ids, clientGuid, tx));
    },

    /** Public/preview rendering: swaps linked blocks for their current shared version. */
    resolveContent: async <T extends Component>(
        content: T[] | null | undefined,
        clientGuid: string,
        tx?: DbOrTx
    ): Promise<T[] | null> => {
        if (!content) return null;
        const map = await sharedBlockService.loadContentMap(content, clientGuid, tx);
        return map.size ? applySharedBlocks(content, map) : content;
    },

    /**
     * Called inside a page save transaction. Validates that every referenced
     * sharedId belongs to the tenant, applies the shared edits the user actually
     * made (optimistically locked), then refreshes every snapshot from the
     * database so a stale copy can never overwrite or outlive a newer version.
     */
    prepareContentForSave: async (
        content: Component[],
        sharedUpdates: SharedUpdateInput[] | undefined,
        clientGuid: string,
        tx: DbOrTx
    ): Promise<{ content: Component[]; sharedVersions: Record<string, string> }> => {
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
            await sharedBlockService.update(u.id, { props: u.props, baseUpdatedAt: u.baseUpdatedAt }, clientGuid, tx);
        }
        if (!ids.length) return { content, sharedVersions: {} };
        const map = await sharedBlockService.loadContentMap(content, clientGuid, tx);
        return { content: applySharedBlocks(content, map), sharedVersions: versionsOf(map) };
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
        const map = await sharedBlockService.loadContentMap(content, clientGuid);
        return { content: map.size ? applySharedBlocks(content, map) : content, sharedVersions: versionsOf(map) };
    },

    /** Like resolveForEditor for many pages at once (one query for the whole list). */
    resolveManyForEditor: async <R extends { content: Component[] | null }>(
        rows: R[],
        clientGuid: string
    ): Promise<R[]> => {
        const ids = new Set(rows.flatMap((r) => collectSharedIds(r.content)));
        if (!ids.size) return rows;
        const map = toContentMap(await sharedBlockRepository.getByIds([...ids], clientGuid));
        return rows.map((r) => (r.content ? { ...r, content: applySharedBlocks(r.content, map) } : r));
    },
};
