import { api } from "./client";

export type SetupAction = "created" | "existing" | "updated" | "skipped";

export interface RecipeBlogSetupResult {
  collection: { id: string; action: SetupAction };
  pages: { slug: string; title: string; action: SetupAction }[];
  homeSlug: { value: string | null; action: SetupAction };
}

export interface StandardRecipePagesResult {
  collection: { id: string; action: SetupAction };
  pages: { slug: string; title: string; action: SetupAction }[];
  reused: string[];
  fields?: { action: SetupAction; added: string[]; removed: string[] };
  upgradedTemplates?: number;
}

export const setupApi = {
  /** Creates new standard list/single templates and assigns them; never edits existing pages. */
  recipePages: () => api.post<StandardRecipePagesResult>("/api/setup/recipe-pages", {}),
  /** Idempotent: creates only what is missing, never overwrites content. */
  recipeBlog: () => api.post<RecipeBlogSetupResult>("/api/setup/recipe-blog", {}),
};
