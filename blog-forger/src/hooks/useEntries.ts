import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryOptions,
} from "@tanstack/react-query";
import { collectionsApi, entriesApi } from "@/lib/api";
import type {
  CreateEntryInput,
  EntryRecord,
  ListEntriesParams,
  ListEntriesResponse,
  UpdateEntryInput,
} from "@/lib/api/types";

export const ENTRIES_QUERY_KEYS = {
  all: ["entries"] as const,
  list: (collectionId: string, params: ListEntriesParams) =>
    [...ENTRIES_QUERY_KEYS.all, "list", collectionId, params] as const,
  detail: (id: string) => [...ENTRIES_QUERY_KEYS.all, "detail", id] as const,
};

export const useEntriesList = (
  collectionId: string | null | undefined,
  params: ListEntriesParams = {},
  options?: Omit<UseQueryOptions<ListEntriesResponse>, "queryKey" | "queryFn" | "enabled">
) => {
  const query: ListEntriesParams = {
    ...params,
    page: params.page ?? 1,
    limit: params.limit ?? 50,
  };
  return useQuery<ListEntriesResponse>({
    queryKey: ENTRIES_QUERY_KEYS.list(collectionId ?? "__none__", query),
    queryFn: () => collectionsApi.listEntries(collectionId as string, query),
    enabled: Boolean(collectionId),
    ...options,
  });
};

export const useEntry = (
  id: string | null | undefined,
  options?: Omit<UseQueryOptions<EntryRecord>, "queryKey" | "queryFn" | "enabled">
) =>
  useQuery<EntryRecord>({
    queryKey: ENTRIES_QUERY_KEYS.detail(id ?? "__none__"),
    queryFn: () => entriesApi.getById(id as string),
    enabled: Boolean(id),
    ...options,
  });

export const useCreateEntry = (collectionId: string) => {
  const qc = useQueryClient();
  return useMutation<EntryRecord, Error, CreateEntryInput>({
    mutationFn: (input) => collectionsApi.createEntry(collectionId, input),
    onSuccess: (data) => {
      qc.setQueryData(ENTRIES_QUERY_KEYS.detail(data.id), data);
      qc.invalidateQueries({ queryKey: ENTRIES_QUERY_KEYS.all });
      qc.invalidateQueries({ queryKey: ["collections"] });
    },
  });
};

export const useUpdateEntry = () => {
  const qc = useQueryClient();
  return useMutation<EntryRecord, Error, { id: string; input: UpdateEntryInput }>({
    mutationFn: ({ id, input }) => entriesApi.update(id, input),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ENTRIES_QUERY_KEYS.all });
      qc.setQueryData(ENTRIES_QUERY_KEYS.detail(data.id), data);
    },
  });
};

export const useDeleteEntry = () => {
  const qc = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: (id) => entriesApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ENTRIES_QUERY_KEYS.all });
      qc.invalidateQueries({ queryKey: ["collections"] });
    },
  });
};
