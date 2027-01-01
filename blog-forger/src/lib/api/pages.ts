import { api } from "./client";
import type {
  CreatePageInput,
  ListPagesResponse,
  PagePair,
  PageRecord,
  UpdatePageInput,
} from "./types";

export const pagesApi = {
  list: (params: { page?: number; limit?: number } = {}) =>
    api.get<ListPagesResponse>("/api/pages", {
      query: { page: params.page, limit: params.limit },
    }),

  getById: (id: string) => api.get<PageRecord>(`/api/pages/${id}`),

  create: (input: CreatePageInput) => api.post<PagePair>("/api/pages", input),

  update: (id: string, input: UpdatePageInput) =>
    api.put<PagePair>(`/api/pages/${id}`, input),

  delete: (id: string) => api.delete(`/api/pages/${id}`),
};
