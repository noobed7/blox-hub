import { api } from "./client";

/** Mirrors the fixed list of destinations the backend accepts. */
export type QuickAction =
  | { type: "new-entry"; collectionId: string }
  | { type: "edit-page"; pageId: string }
  | {
      type:
        | "new-page"
        | "comments"
        | "messages"
        | "upload-media"
        | "design"
        | "settings"
        | "view-site";
    };

/** `actions: null` means the blog uses the standard shortcuts. */
export type QuickActionsResponse = { actions: QuickAction[] | null };

export const quickActionsApi = {
  get: () => api.get<QuickActionsResponse>("/api/quick-actions"),
  save: (actions: QuickAction[] | null) =>
    api.put<QuickActionsResponse>("/api/quick-actions", { actions }),
};
