import * as z from "zod";
import { COMMENT_STATUS } from "@/constants/commentStatus";

export const createCommentSchema = z.object({
    pageId: z.uuid(),
    entryId: z.uuid().optional(),
    author: z.string().min(1).max(255),
    // Optional: visitors may comment as guests.
    email: z.string().trim().max(255).pipe(z.union([z.literal(""), z.email()])).default(""),
    // Optional; a missing scheme is added (people type "example.com").
    website: z
        .string()
        .trim()
        .max(255)
        .transform((v) => (v && !/^[a-z][a-z0-9+.-]*:/i.test(v) ? `https://${v}` : v))
        .pipe(z.union([z.literal(""), z.url({ protocol: /^https?$/ })]))
        .optional(),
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
    website: string | null;
    content: string;
    status: string;
    parentId: string | null;
    /** A reply written from the admin, which needs no moderation. */
    isAdmin: boolean;
    /** How many visitors found it helpful. */
    helpful: number;
    date: string;
    replies: CommentDetail[];
};

export type PublicCommentDetail = {
    id: string;
    author: string;
    website: string | null;
    content: string;
    date: string;
    parentId: string | null;
    helpful: number;
    /** Whether this browser is one of them. */
    helpfulByMe: boolean;
    replies: PublicCommentDetail[];
};
