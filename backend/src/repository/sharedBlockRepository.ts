import { and, eq, inArray, sql } from "drizzle-orm";
import db, { DbOrTx } from "@/db";
import { pagesTable, sharedBlocksTable } from "@/db/index";

type SharedRow = typeof sharedBlocksTable.$inferSelect;

export const sharedBlockRepository = {
    list: async (clientGuid: string, tx?: DbOrTx): Promise<SharedRow[]> => {
        const client = tx ?? db;
        return await client
            .select()
            .from(sharedBlocksTable)
            .where(eq(sharedBlocksTable.clientGuid, clientGuid))
            .orderBy(sharedBlocksTable.name);
    },

    /** Tenant-scoped: ids belonging to another tenant are simply not returned. */
    getByIds: async (ids: string[], clientGuid: string, tx?: DbOrTx): Promise<SharedRow[]> => {
        if (!ids.length) return [];
        const client = tx ?? db;
        return await client
            .select()
            .from(sharedBlocksTable)
            .where(and(eq(sharedBlocksTable.clientGuid, clientGuid), inArray(sharedBlocksTable.id, ids)));
    },

    insert: async (
        data: { clientGuid: string; name: string; type: string; props: Record<string, unknown> },
        tx?: DbOrTx
    ): Promise<SharedRow> => {
        const client = tx ?? db;
        const now = new Date(); // set from JS so updatedAt keeps ms precision (used as an optimistic version)
        const [row] = await client
            .insert(sharedBlocksTable)
            .values({ ...data, createdAt: now, updatedAt: now })
            .returning();
        return row;
    },

    /** Updates only when updatedAt still equals `baseUpdatedAt` (when given). Returns null when no row matched. */
    update: async (
        id: string,
        clientGuid: string,
        data: { name?: string; props?: Record<string, unknown>; draftProps?: Record<string, unknown> | null },
        baseUpdatedAt: Date | undefined,
        tx?: DbOrTx
    ): Promise<SharedRow | null> => {
        const client = tx ?? db;
        const [row] = await client
            .update(sharedBlocksTable)
            // updatedAt is the version of the content: renaming keeps it, so that
            // editors that have the block open can still save their changes.
            .set(data.props || data.draftProps !== undefined ? { ...data, updatedAt: new Date() } : data)
            .where(and(
                eq(sharedBlocksTable.id, id),
                eq(sharedBlocksTable.clientGuid, clientGuid),
                baseUpdatedAt ? eq(sharedBlocksTable.updatedAt, baseUpdatedAt) : undefined
            ))
            .returning();
        return row ?? null;
    },

    delete: async (id: string, clientGuid: string, tx?: DbOrTx): Promise<void> => {
        await (tx ?? db)
            .delete(sharedBlocksTable)
            .where(and(eq(sharedBlocksTable.clientGuid, clientGuid), eq(sharedBlocksTable.id, id)));
    },

    /** Pages (draft and published rows) of the tenant whose content mentions any sharedId. */
    listPagesWithSharedRefs: async (clientGuid: string, tx?: DbOrTx) => {
        const client = tx ?? db;
        return await client
            .select({
                id: pagesTable.id,
                slug: pagesTable.slug,
                title: pagesTable.title,
                status: pagesTable.status,
                content: pagesTable.content,
            })
            .from(pagesTable)
            .where(and(
                eq(pagesTable.clientGuid, clientGuid),
                sql`${pagesTable.content}::text like '%"sharedId"%'`
            ));
    },
};
