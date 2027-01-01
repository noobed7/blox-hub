import * as z from "zod";
import { COMMENT_STATUS } from "@/constants/commentStatus";

export const createCommentSchema = z.object({
    pageId: z.uuid(),
    entryId: z.uuid().optional(),
    author: z.string().min(1).max(255),
    email: z.email().max(255),
    content: z.string().min(1).max(1000),
    parentId: z.uuid().optional(),
});

export const updateCommentStatusSchema = z.object({
    status: z.enum(COMMENT_STATUS),
});

export const createReplySchema = z.object({
    content: z.string().min(1).max(1000),
});

export type CreateCommentInput = z.infer<typeof createCommentSchema>;
export type UpdateCommentStatusInput = z.infer<typeof updateCommentStatusSchema>;
export type CreateReplyInput = z.infer<typeof createReplySchema>;

export type CommentDetail = {
    id: string;
    pageId: string;
    entryId: string | null;
    postTitle: string;
    author: string;
    email: string;
    content: string;
    status: string;
    parentId: string | null;
    date: string;
    replies: CommentDetail[];
};

export type PublicCommentDetail = {
    id: string;
    author: string;
    content: string;
    date: string;
    parentId: string | null;
    replies: PublicCommentDetail[];
};
