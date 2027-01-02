import { api } from "./client";
import type { EntryRecord, UpdateEntryInput } from "./types";

export const entriesApi = {
  getById: (id: string) => api.get<EntryRecord>(`/api/entries/${id}`),

  update: (id: string, input: UpdateEntryInput) =>
    api.put<EntryRecord>(`/api/entries/${id}`, input),

  createPreviewToken: (id: string) =>
    api.post<{ token: string; expiresAt: number }>(`/api/entries/${id}/preview-token`),

  delete: (id: string) => api.delete(`/api/entries/${id}`),
};
