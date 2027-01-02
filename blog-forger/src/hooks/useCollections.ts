import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryOptions,
} from "@tanstack/react-query";
import { collectionsApi } from "@/lib/api";
import type {
  CollectionRecord,
  CreateCollectionInput,
  UpdateCollectionInput,
} from "@/lib/api/types";

export const COLLECTIONS_QUERY_KEYS = {
  all: ["collections"] as const,
  detail: (id: string) => [...COLLECTIONS_QUERY_KEYS.all, "detail", id] as const,
};

export const useCollectionsList = (
  options?: Omit<UseQueryOptions<CollectionRecord[]>, "queryKey" | "queryFn">
) =>
  useQuery<CollectionRecord[]>({
    queryKey: COLLECTIONS_QUERY_KEYS.all,
    queryFn: () => collectionsApi.list(),
    ...options,
  });

export const useCollection = (
  id: string | null | undefined,
  options?: Omit<UseQueryOptions<CollectionRecord>, "queryKey" | "queryFn" | "enabled">
) =>
  useQuery<CollectionRecord>({
    queryKey: COLLECTIONS_QUERY_KEYS.detail(id ?? "__none__"),
    queryFn: () => collectionsApi.getById(id as string),
    enabled: Boolean(id),
    ...options,
  });

export const useCreateCollection = () => {
  const qc = useQueryClient();
  return useMutation<CollectionRecord, Error, CreateCollectionInput>({
    mutationFn: (input) => collectionsApi.create(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: COLLECTIONS_QUERY_KEYS.all });
    },
  });
};

export const useUpdateCollection = () => {
  const qc = useQueryClient();
  return useMutation<
    CollectionRecord,
    Error,
    { id: string; input: UpdateCollectionInput }
  >({
    mutationFn: ({ id, input }) => collectionsApi.update(id, input),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: COLLECTIONS_QUERY_KEYS.all });
      qc.setQueryData(COLLECTIONS_QUERY_KEYS.detail(data.id), data);
    },
  });
};

export const useDeleteCollection = () => {
  const qc = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: (id) => collectionsApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: COLLECTIONS_QUERY_KEYS.all });
    },
  });
};
