import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryOptions,
} from "@tanstack/react-query";
import { categoriesApi } from "@/lib/api";
import type {
  CategoryRecord,
  CreateCategoryInput,
  UpdateCategoryInput,
} from "@/lib/api/types";

export const CATEGORIES_QUERY_KEYS = {
  all: ["categories"] as const,
  list: (collectionId?: string) =>
    [...CATEGORIES_QUERY_KEYS.all, "list", collectionId ?? "all"] as const,
};

export const useCategoriesList = (
  collectionId?: string,
  options?: Omit<UseQueryOptions<CategoryRecord[]>, "queryKey" | "queryFn">
) =>
  useQuery<CategoryRecord[]>({
    queryKey: CATEGORIES_QUERY_KEYS.list(collectionId),
    queryFn: () => categoriesApi.list(collectionId),
    ...options,
  });

export const useCreateCategory = () => {
  const qc = useQueryClient();
  return useMutation<CategoryRecord, Error, CreateCategoryInput>({
    mutationFn: (input) => categoriesApi.create(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CATEGORIES_QUERY_KEYS.all });
    },
  });
};

export const useUpdateCategory = () => {
  const qc = useQueryClient();
  return useMutation<CategoryRecord, Error, { id: string; input: UpdateCategoryInput }>({
    mutationFn: ({ id, input }) => categoriesApi.update(id, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CATEGORIES_QUERY_KEYS.all });
    },
  });
};

export const useDeleteCategory = () => {
  const qc = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: (id) => categoriesApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CATEGORIES_QUERY_KEYS.all });
    },
  });
};
