import { api } from "./client";

export type SetupAction = "created" | "existing" | "updated" | "skipped";

export interface RecipeBlogSetupResult {
  collection: { id: string; action: SetupAction };
  pages: { slug: string; title: string; action: SetupAction }[];
  homeSlug: { value: string | null; action: SetupAction };
}

export const setupApi = {
  /** Idempotent: creates only what is missing, never overwrites content. */
  recipeBlog: () => api.post<RecipeBlogSetupResult>("/api/setup/recipe-blog", {}),
};
