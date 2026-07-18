export const COMMENT_STATUS = {
    APPROVED: "approved",
    PENDING: "pending",
    SPAM: "spam",
} as const;

export type CommentStatus = (typeof COMMENT_STATUS)[keyof typeof COMMENT_STATUS];
