import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryOptions,
} from "@tanstack/react-query";
import { pagesApi } from "@/lib/api";
import type {
  CreatePageInput,
  ListPagesResponse,
  PagePair,
  PageRecord,
  UpdatePageInput,
} from "@/lib/api/types";

export const PAGES_QUERY_KEYS = {
  all: ["pages"] as const,
  list: (params: { page: number; limit: number }) =>
    [...PAGES_QUERY_KEYS.all, "list", params] as const,
  detail: (id: string) => [...PAGES_QUERY_KEYS.all, "detail", id] as const,
};

export const usePagesList = (
  params: { page?: number; limit?: number } = {},
  options?: Omit<UseQueryOptions<ListPagesResponse>, "queryKey" | "queryFn">
) => {
  const page = params.page ?? 1;
  const limit = params.limit ?? 20;
  return useQuery<ListPagesResponse>({
    queryKey: PAGES_QUERY_KEYS.list({ page, limit }),
    queryFn: () => pagesApi.list({ page, limit }),
    ...options,
  });
};

/**
 * Every page record. A page is a draft and a published record that can fall in
 * different batches, so screens that list pages need all of them.
 */
export const useAllPages = (options: { enabled?: boolean } = {}) =>
  useQuery<ListPagesResponse>({
    ...options,
    queryKey: [...PAGES_QUERY_KEYS.all, "every"],
    queryFn: async () => {
      const first = await pagesApi.list({ page: 1, limit: 100 });
      const pages = [...first.pages];
      for (let page = 2; page <= first.totalPages; page++) {
        pages.push(...(await pagesApi.list({ page, limit: 100 })).pages);
      }
      return { ...first, pages };
    },
  });

export const usePage = (
  id: string | null | undefined,
  options?: Omit<UseQueryOptions<PageRecord>, "queryKey" | "queryFn" | "enabled">
) =>
  useQuery<PageRecord>({
    queryKey: PAGES_QUERY_KEYS.detail(id ?? "__none__"),
    queryFn: () => pagesApi.getById(id as string),
    enabled: Boolean(id),
    ...options,
  });

export const useCreatePage = () => {
  const qc = useQueryClient();
  return useMutation<PagePair, Error, CreatePageInput>({
    mutationFn: (input) => pagesApi.create(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: PAGES_QUERY_KEYS.all });
    },
  });
};

export const useUpdatePage = () => {
  const qc = useQueryClient();
  return useMutation<PagePair, Error, { id: string; input: UpdatePageInput }>({
    mutationFn: ({ id, input }) => pagesApi.update(id, input),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: PAGES_QUERY_KEYS.all });
      qc.setQueryData(PAGES_QUERY_KEYS.detail(data.draft.id), data.draft);
    },
  });
};

export const useDeletePage = () => {
  const qc = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: (id) => pagesApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: PAGES_QUERY_KEYS.all });
    },
  });
};
