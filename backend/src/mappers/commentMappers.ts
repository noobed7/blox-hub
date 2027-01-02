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
    replies: CommentDetail[] = []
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
    date: row.createdOn.toISOString(),
    replies,
});

export const toPublicComment = (
    row: CommentRow,
    replies: PublicCommentDetail[] = []
): PublicCommentDetail => ({
    id: row.id,
    author: row.author,
    website: safeWebsite(row.website),
    content: row.content,
    date: row.createdOn.toISOString(),
    parentId: row.parentId,
    replies,
});

export const buildPublicCommentTree = (
    rows: CommentRow[]
): PublicCommentDetail[] => {
    const topLevel = rows.filter(r => !r.parentId);
    const replies = rows.filter(r => r.parentId);

    return topLevel.map(parent => toPublicComment(
        parent,
        replies
            .filter(r => r.parentId === parent.id)
            .map(r => toPublicComment(r))
    ));
};
