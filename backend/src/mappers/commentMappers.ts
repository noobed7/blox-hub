import type { CommentDetail, PublicCommentDetail } from "@/types/comment";

type CommentRow = {
    id: string;
    pageId: string;
    entryId?: string | null;
    author: string;
    email: string;
    website?: string | null;
    content: string;
    status: string;
    parentId: string | null;
    createdOn: Date;
    [key: string]: unknown;
};

/** Only http(s) addresses are ever handed to the public page (imported rows are not validated). */
const safeWebsite = (value: string | null | undefined): string | null =>
    value && /^https?:\/\//i.test(value) ? value : null;

export const toCommentDetail = (
    row: CommentRow,
    postTitle: string,
    replies: CommentDetail[] = [],
    helpful = 0
): CommentDetail => ({
    id: row.id,
    pageId: row.pageId,
    entryId: row.entryId ?? null,
    postTitle,
    author: row.author,
    email: row.email,
    website: row.website ?? null,
    content: row.content,
    status: row.status,
    parentId: row.parentId,
    isAdmin: Boolean(row.parentId) && row.email === "",
    helpful,
    date: row.createdOn.toISOString(),
    replies,
});

export type HelpfulVotes = { counts: Map<string, number>; mine: Set<string> };

const NO_VOTES: HelpfulVotes = { counts: new Map(), mine: new Set() };

export const toPublicComment = (
    row: CommentRow,
    replies: PublicCommentDetail[] = [],
    votes: HelpfulVotes = NO_VOTES
): PublicCommentDetail => ({
    id: row.id,
    author: row.author,
    website: safeWebsite(row.website),
    content: row.content,
    date: row.createdOn.toISOString(),
    parentId: row.parentId,
    helpful: votes.counts.get(row.id) ?? 0,
    helpfulByMe: votes.mine.has(row.id),
    replies,
});

export const buildPublicCommentTree = (
    rows: CommentRow[],
    votes: HelpfulVotes = NO_VOTES
): PublicCommentDetail[] => {
    const topLevel = rows.filter(r => !r.parentId);
    const replies = rows.filter(r => r.parentId);

    return topLevel.map(parent => toPublicComment(
        parent,
        replies
            .filter(r => r.parentId === parent.id)
            .map(r => toPublicComment(r, [], votes)),
        votes
    ));
};
