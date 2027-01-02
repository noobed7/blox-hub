import { z } from "zod";

export const MAX_QUICK_ACTIONS = 30;

/** Where a Home screen shortcut may lead. A fixed list: there are no free-form URLs. */
export const quickActionSchema = z.discriminatedUnion("type", [
    z.strictObject({ type: z.literal("new-entry"), collectionId: z.uuid() }),
    z.strictObject({ type: z.literal("edit-page"), pageId: z.uuid() }),
    z.strictObject({
        type: z.enum(["new-page", "comments", "messages", "upload-media", "design", "settings", "view-site"]),
    }),
]);

export type QuickAction = z.infer<typeof quickActionSchema>;

export const quickActionKey = (a: QuickAction) =>
    a.type === "new-entry" ? `${a.type}:${a.collectionId}` : a.type === "edit-page" ? `${a.type}:${a.pageId}` : a.type;

export const updateQuickActionsSchema = z.strictObject({
    /** null goes back to the standard shortcuts. */
    actions: z
        .array(quickActionSchema)
        .max(MAX_QUICK_ACTIONS)
        .refine((list) => new Set(list.map(quickActionKey)).size === list.length, "A shortcut is listed twice")
        .nullable(),
});

export type QuickActionsResponse = { actions: QuickAction[] | null };
