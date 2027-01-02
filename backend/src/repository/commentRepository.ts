import { and, count, desc, eq, inArray, isNotNull, isNull, ne, notInArray, or, sql } from "drizzle-orm";
import db, { DbOrTx } from "@/db";
import { collectionEntriesTable, collectionsTable, commentsTable } from "@/db/index";
import { CommentStatus, COMMENT_STATUS } from "../constants/commentStatus";

type CommentRow = typeof commentsTable.$inferSelect;
type NewComment = typeof commentsTable.$inferInsert;

/** Replies written from the admin carry no email address; visitors must give one. */
const fromVisitor = or(isNull(commentsTable.parentId), ne(commentsTable.email, ""));

export const commentRepository = {
    getById: async (
        id: string,
        clientGuid: string,
        tx?: DbOrTx
    ): Promise<CommentRow | undefined> => {
        const client = tx ?? db;
        const [row] = await client
            .select()
            .from(commentsTable)
            .where(
                and(
                    eq(commentsTable.id, id),
                    eq(commentsTable.clientGuid, clientGuid)
                )
            );
        return row;
    },

    listAll: async (
        clientGuid: string,
        limit: number,
        offset: number,
        status?: CommentStatus,
        tx?: DbOrTx
    ): Promise<{ rows: CommentRow[]; total: number }> => {
        const client = tx ?? db;
        // Threads are listed by their first comment. With a status filter, a thread
        // also qualifies when a visitor's reply in it has that status.
        const where = and(
            eq(commentsTable.clientGuid, clientGuid),
            isNull(commentsTable.parentId),
            status
                ? or(
                    eq(commentsTable.status, status),
                    inArray(
                        commentsTable.id,
                        client.select({ id: sql<string>`${commentsTable.parentId}` })
                            .from(commentsTable)
                            .where(and(
                                eq(commentsTable.clientGuid, clientGuid),
                                eq(commentsTable.status, status),
                                isNotNull(commentsTable.parentId),
                                ne(commentsTable.email, "")
                            ))
                    )
                )
                : undefined
        );

        const [rows, [{ total }]] = await Promise.all([
            client.select()
                .from(commentsTable)
                .where(where)
                .orderBy(desc(commentsTable.createdOn))
                .limit(limit)
                .offset(offset),
            client.select({ total: count() }).from(commentsTable).where(where),
        ]);

        return { rows, total };
    },

    listReplies: async (
        parentIds: string[],
        clientGuid: string,
        tx?: DbOrTx
    ): Promise<CommentRow[]> => {
        if (!parentIds.length) return [];

        const client = tx ?? db;
        return await client.select()
            .from(commentsTable)
            .where(and(
                eq(commentsTable.clientGuid, clientGuid),
                inArray(commentsTable.parentId, parentIds)
            ))
            .orderBy(commentsTable.createdOn);
    },

    hasApprovedCommentByEmail: async (
        email: string,
        clientGuid: string,
        tx?: DbOrTx
    ): Promise<boolean> => {
        const client = tx ?? db;
        const [row] = await client
            .select({ id: commentsTable.id })
            .from(commentsTable)
            .where(and(
                eq(commentsTable.clientGuid, clientGuid),
                eq(commentsTable.email, email),
                eq(commentsTable.status, COMMENT_STATUS.APPROVED)
            ))
            .limit(1);
        return Boolean(row);
    },

    listApprovedByPage: async (
        pageId: string,
        clientGuid: string,
        entryId?: string | null,
        tx?: DbOrTx
    ): Promise<CommentRow[]> => {
        const client = tx ?? db;
        return await client.select()
            .from(commentsTable)
            .where(and(
                eq(commentsTable.clientGuid, clientGuid),
                // An entry's thread follows the entry, whichever template page
                // currently renders it.
                entryId
                    ? eq(commentsTable.entryId, entryId)
                    : and(eq(commentsTable.pageId, pageId), isNull(commentsTable.entryId)),
                eq(commentsTable.status, "approved")
            ))
            .orderBy(commentsTable.createdOn)
            .limit(1000);
    },

    /** Re-homes entry comments off pages that are about to be deleted, onto their
     *  collection's current single-entry template. */
    moveEntryComments: async (
        pageIds: string[],
        clientGuid: string,
        tx?: DbOrTx
    ): Promise<void> => {
        const client = tx ?? db;
        const target = sql`(select c.single_template_page_id from ${collectionEntriesTable} e
            join ${collectionsTable} c on c.id = e.collection_id
            where e.id = ${commentsTable.entryId})`;
        await client
            .update(commentsTable)
            .set({ pageId: sql`${target}` })
            .where(and(
                eq(commentsTable.clientGuid, clientGuid),
                inArray(commentsTable.pageId, pageIds),
                isNotNull(commentsTable.entryId),
                notInArray(target, pageIds)
            ));
    },

    insert: async (comment: NewComment, tx?: DbOrTx): Promise<CommentRow> => {
        const client = tx ?? db;
        const [result] = await client
            .insert(commentsTable)
            .values(comment)
            .returning();
        return result;
    },

    updateStatus: async (
        id: string,
        clientGuid: string,
        status: CommentStatus,
        tx?: DbOrTx
    ): Promise<CommentRow | null> => {
        const client = tx ?? db;
        const [updated] = await client
            .update(commentsTable)
            .set({ status })
            .where(and(
                eq(commentsTable.id, id),
                eq(commentsTable.clientGuid, clientGuid)
            ))
            .returning();
        return updated ?? null;
    },

    deleteById: async (
        id: string,
        clientGuid: string,
        tx?: DbOrTx
    ): Promise<CommentRow | null> => {
        const client = tx ?? db;

        await client
            .delete(commentsTable)
            .where(and(
                eq(commentsTable.parentId, id),
                eq(commentsTable.clientGuid, clientGuid)
            ));

        const [deleted] = await client
            .delete(commentsTable)
            .where(and(
                eq(commentsTable.id, id),
                eq(commentsTable.clientGuid, clientGuid)
            ))
            .returning();
        return deleted ?? null;
    },

    deleteByEntryId: async (
        entryId: string,
        clientGuid: string,
        tx?: DbOrTx
    ): Promise<void> => {
        const client = tx ?? db;
        await client
            .delete(commentsTable)
            .where(and(
                eq(commentsTable.entryId, entryId),
                eq(commentsTable.clientGuid, clientGuid)
            ));
    },

    countByStatus: async (clientGuid: string, tx?: DbOrTx): Promise<Record<string, number>> => {
        const client = tx ?? db;
        const rows = await client.select({
            status: commentsTable.status,
            count: count(),
        })
            .from(commentsTable)
            .where(and(
                eq(commentsTable.clientGuid, clientGuid),
                fromVisitor
            ))
            .groupBy(commentsTable.status);

        const counts: Record<string, number> = { approved: 0, pending: 0, spam: 0 };
        for (const row of rows) {
            counts[row.status] = row.count;
        }
        return counts;
    },
};
