import { api } from "./client";
import type {
  CollectionRecord,
  CreateCollectionInput,
  CreateEntryInput,
  EntryRecord,
  ListEntriesResponse,
  UpdateCollectionInput,
} from "./types";

export const collectionsApi = {
  list: () => api.get<CollectionRecord[]>("/api/collections"),

  getById: (id: string) => api.get<CollectionRecord>(`/api/collections/${id}`),

  create: (input: CreateCollectionInput) =>
    api.post<CollectionRecord>("/api/collections", input),

  update: (id: string, input: UpdateCollectionInput) =>
    api.put<CollectionRecord>(`/api/collections/${id}`, input),

  delete: (id: string) => api.delete(`/api/collections/${id}`),

  listEntries: (
    collectionId: string,
    params: { page?: number; limit?: number; status?: string } = {}
  ) =>
    api.get<ListEntriesResponse>(`/api/collections/${collectionId}/entries`, {
      query: { page: params.page, limit: params.limit, status: params.status },
    }),

  createEntry: (collectionId: string, input: CreateEntryInput) =>
    api.post<EntryRecord>(`/api/collections/${collectionId}/entries`, input),
};
