import { and, count, eq, isNull } from "drizzle-orm";
import db, { DbOrTx } from "@/db";
import { likesTable } from "@/db/index";

/** A like points at an entry, or at a static page (entryId null). */
export type LikeTarget = { entryId: string; pageId?: undefined } | { entryId?: null; pageId: string };

const targetWhere = (clientGuid: string, target: LikeTarget) =>
    target.entryId
        ? and(eq(likesTable.clientGuid, clientGuid), eq(likesTable.entryId, target.entryId))
        : and(
            eq(likesTable.clientGuid, clientGuid),
            isNull(likesTable.entryId),
            eq(likesTable.pageId, target.pageId as string)
        );

export const likeRepository = {
    count: async (clientGuid: string, target: LikeTarget, tx?: DbOrTx): Promise<number> => {
        const [row] = await (tx ?? db).select({ total: count() }).from(likesTable).where(targetWhere(clientGuid, target));
        return Number(row?.total ?? 0);
    },

    has: async (clientGuid: string, target: LikeTarget, voter: string, tx?: DbOrTx): Promise<boolean> => {
        const rows = await (tx ?? db)
            .select({ id: likesTable.id })
            .from(likesTable)
            .where(and(targetWhere(clientGuid, target), eq(likesTable.voter, voter)))
            .limit(1);
        return rows.length > 0;
    },

    /** Idempotent: a second like from the same voter is ignored by the unique index. */
    add: async (clientGuid: string, target: LikeTarget, voter: string, tx?: DbOrTx): Promise<void> => {
        await (tx ?? db)
            .insert(likesTable)
            .values({
                clientGuid,
                entryId: target.entryId ?? null,
                pageId: target.entryId ? null : (target.pageId as string),
                voter,
            })
            .onConflictDoNothing();
    },

    remove: async (clientGuid: string, target: LikeTarget, voter: string, tx?: DbOrTx): Promise<void> => {
        await (tx ?? db)
            .delete(likesTable)
            .where(and(targetWhere(clientGuid, target), eq(likesTable.voter, voter)));
    },
};
