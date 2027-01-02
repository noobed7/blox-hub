import { api } from "./client";
import type {
  CategoryRecord,
  CreateCategoryInput,
  UpdateCategoryInput,
} from "./types";

export const categoriesApi = {
  list: (collectionId?: string) =>
    api.get<CategoryRecord[]>("/api/categories", {
      query: { collectionId },
    }),

  create: (input: CreateCategoryInput) =>
    api.post<CategoryRecord>("/api/categories", input),

  update: (id: string, input: UpdateCategoryInput) =>
    api.put<CategoryRecord>(`/api/categories/${id}`, input),

  delete: (id: string) => api.delete(`/api/categories/${id}`),
};
