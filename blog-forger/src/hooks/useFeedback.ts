import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { contactMessagesApi, subscribersApi } from "@/lib/api";
import type { ListContactMessagesResponse, ListSubscribersResponse } from "@/lib/api/types";

export const FEEDBACK_QUERY_KEYS = {
  messages: ["contact-messages"] as const,
  subscribers: ["subscribers"] as const,
};

export const useContactMessages = (params: { page: number; limit: number; unread: boolean }) =>
  useQuery<ListContactMessagesResponse>({
    queryKey: [...FEEDBACK_QUERY_KEYS.messages, params],
    queryFn: () => contactMessagesApi.list(params),
    placeholderData: keepPreviousData,
  });

export const useSetMessageRead = () => {
  const qc = useQueryClient();
  return useMutation<unknown, Error, { id: string; isRead: boolean }>({
    mutationFn: ({ id, isRead }) => contactMessagesApi.setRead(id, isRead),
    onSuccess: () => qc.invalidateQueries({ queryKey: FEEDBACK_QUERY_KEYS.messages }),
  });
};

export const useDeleteContactMessage = () => {
  const qc = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: (id) => contactMessagesApi.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: FEEDBACK_QUERY_KEYS.messages }),
  });
};

export const useSubscribers = (params: { page: number; limit: number; search: string }) =>
  useQuery<ListSubscribersResponse>({
    queryKey: [...FEEDBACK_QUERY_KEYS.subscribers, params],
    queryFn: () => subscribersApi.list({ ...params, search: params.search || undefined }),
    placeholderData: keepPreviousData,
  });

export const useDeleteSubscriber = () => {
  const qc = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: (id) => subscribersApi.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: FEEDBACK_QUERY_KEYS.subscribers }),
  });
};
