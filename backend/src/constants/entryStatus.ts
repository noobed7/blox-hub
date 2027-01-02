export const ENTRY_STATUS = {
    DRAFT: "draft",
    PUBLISHED: "published",
} as const;

export type EntryStatus = (typeof ENTRY_STATUS)[keyof typeof ENTRY_STATUS];
