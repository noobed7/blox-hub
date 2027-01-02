import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { commentsApi } from "@/lib/api";
import type {
  CommentStatus,
  ListCommentsResponse,
} from "@/lib/api/types";

export const COMMENTS_QUERY_KEYS = {
  all: ["comments"] as const,
  list: (params: { page: number; limit: number; status?: CommentStatus }) =>
    [...COMMENTS_QUERY_KEYS.all, "list", params] as const,
};

export const useCommentsList = (
  params: { page?: number; limit?: number; status?: CommentStatus } = {}
) => {
  const page = params.page ?? 1;
  const limit = params.limit ?? 100;
  const status = params.status;
  return useQuery<ListCommentsResponse>({
    queryKey: COMMENTS_QUERY_KEYS.list({ page, limit, status }),
    queryFn: () => commentsApi.list({ page, limit, status }),
  });
};

/** The moderation list, loaded a page at a time. */
export const useCommentThreads = (status?: CommentStatus, limit = 50) =>
  useInfiniteQuery({
    queryKey: [...COMMENTS_QUERY_KEYS.all, "threads", { status, limit }],
    queryFn: ({ pageParam }) => commentsApi.list({ page: pageParam, limit, status }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  });

export const useUpdateCommentStatus = () => {
  const qc = useQueryClient();
  return useMutation<unknown, Error, { id: string; status: CommentStatus }>({
    mutationFn: ({ id, status }) => commentsApi.updateStatus(id, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: COMMENTS_QUERY_KEYS.all });
    },
  });
};

export const useReplyToComment = () => {
  const qc = useQueryClient();
  return useMutation<unknown, Error, { id: string; content: string }>({
    mutationFn: ({ id, content }) => commentsApi.reply(id, content),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: COMMENTS_QUERY_KEYS.all });
    },
  });
};

export const useDeleteComment = () => {
  const qc = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: (id) => commentsApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: COMMENTS_QUERY_KEYS.all });
    },
  });
};
