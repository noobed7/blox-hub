import { and, count, eq, inArray } from "drizzle-orm";
import db from "@/db";
import { commentLikesTable } from "@/db/index";

const ofVoter = (clientGuid: string, commentId: string, voter: string) =>
    and(
        eq(commentLikesTable.clientGuid, clientGuid),
        eq(commentLikesTable.commentId, commentId),
        eq(commentLikesTable.voter, voter)
    );

export const commentLikeRepository = {
    /** Votes per comment; comments without any are absent. */
    counts: async (clientGuid: string, commentIds: string[]): Promise<Map<string, number>> => {
        if (!commentIds.length) return new Map();
        const rows = await db
            .select({ commentId: commentLikesTable.commentId, total: count() })
            .from(commentLikesTable)
            .where(and(
                eq(commentLikesTable.clientGuid, clientGuid),
                inArray(commentLikesTable.commentId, commentIds)
            ))
            .groupBy(commentLikesTable.commentId);
        return new Map(rows.map((r) => [r.commentId, Number(r.total)]));
    },

    /** Which of these comments the voter marked. */
    markedBy: async (clientGuid: string, commentIds: string[], voter: string): Promise<Set<string>> => {
        if (!commentIds.length) return new Set();
        const rows = await db
            .select({ commentId: commentLikesTable.commentId })
            .from(commentLikesTable)
            .where(and(
                eq(commentLikesTable.clientGuid, clientGuid),
                eq(commentLikesTable.voter, voter),
                inArray(commentLikesTable.commentId, commentIds)
            ));
        return new Set(rows.map((r) => r.commentId));
    },

    /** Idempotent: a second vote from the same voter is ignored. */
    add: async (clientGuid: string, commentId: string, voter: string): Promise<void> => {
        await db.insert(commentLikesTable).values({ clientGuid, commentId, voter }).onConflictDoNothing();
    },

    remove: async (clientGuid: string, commentId: string, voter: string): Promise<void> => {
        await db.delete(commentLikesTable).where(ofVoter(clientGuid, commentId, voter));
    },
};
