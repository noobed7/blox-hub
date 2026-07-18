import type { CommentDetail, PublicCommentDetail } from "@/types/comment";

type CommentRow = {
    id: string;
    pageId: string;
    author: string;
    email: string;
    content: string;
    status: string;
    parentId: string | null;
    createdOn: Date;
    [key: string]: unknown;
};

export const toCommentDetail = (
    row: CommentRow,
    postTitle: string,
    replies: CommentDetail[] = []
): CommentDetail => ({
    id: row.id,
    pageId: row.pageId,
    postTitle,
    author: row.author,
    email: row.email,
    content: row.content,
    status: row.status,
    parentId: row.parentId,
    date: row.createdOn.toISOString(),
    replies,
});

export const toPublicComment = (
    row: CommentRow,
    replies: PublicCommentDetail[] = []
): PublicCommentDetail => ({
    id: row.id,
    author: row.author,
    content: row.content,
    date: row.createdOn.toISOString(),
    parentId: row.parentId,
    replies,
});

export const buildCommentTree = (
    rows: CommentRow[],
    postTitle: string
): CommentDetail[] => {
    const topLevel = rows.filter(r => !r.parentId);
    const replies = rows.filter(r => r.parentId);

    return topLevel.map(parent => toCommentDetail(
        parent,
        postTitle,
        replies
            .filter(r => r.parentId === parent.id)
            .map(r => toCommentDetail(r, postTitle))
    ));
};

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
