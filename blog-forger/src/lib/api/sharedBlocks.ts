import { api } from "./client";
import type { SharedBlockRecord } from "./types";
import type { ComponentType } from "@/components/blog-builder/types";

export const sharedBlocksApi = {
  list: () => api.get<SharedBlockRecord[]>("/api/shared-blocks"),

  create: (input: { name: string; type: ComponentType; props: Record<string, unknown> }) =>
    api.post<SharedBlockRecord>("/api/shared-blocks", input),

  discardDraft: (id: string) => api.delete(`/api/shared-blocks/${id}/draft`),
};
