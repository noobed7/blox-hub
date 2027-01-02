import { api } from "./client";
import type { SavedTemplate } from "./types";
import type { BlogComponent } from "@/components/blog-builder/types";

export const templatesApi = {
  list: () => api.get<SavedTemplate[]>("/api/templates"),

  create: (input: { name: string; description?: string; components: BlogComponent[] }) =>
    api.post<SavedTemplate>("/api/templates", input),

  update: (id: string, components: BlogComponent[]) =>
    api.put<SavedTemplate>(`/api/templates/${id}`, { components }),

  delete: (id: string) => api.delete(`/api/templates/${id}`),
};
