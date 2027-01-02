import { api } from "./client";
import type { SharedBlockRecord } from "./types";
import type { ComponentType } from "@/components/blog-builder/types";

export const sharedBlocksApi = {
  list: () => api.get<SharedBlockRecord[]>("/api/shared-blocks"),

  create: (input: { name: string; type: ComponentType; props: Record<string, unknown> }) =>
    api.post<SharedBlockRecord>("/api/shared-blocks", input),

  rename: (id: string, name: string) => api.put(`/api/shared-blocks/${id}`, { name }),

  /** Pages that used it keep their own copy. */
  delete: (id: string) => api.delete<{ pages: number }>(`/api/shared-blocks/${id}`),

  discardDraft: (id: string) => api.delete(`/api/shared-blocks/${id}/draft`),
};
