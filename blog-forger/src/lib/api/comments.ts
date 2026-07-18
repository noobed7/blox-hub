import { api } from "./client";
import type {
  CommentRecord,
  CommentStatus,
  ListCommentsResponse,
} from "./types";

export const commentsApi = {
  list: (params: { page?: number; limit?: number; status?: CommentStatus } = {}) =>
    api.get<ListCommentsResponse>("/api/comments", {
      query: { page: params.page, limit: params.limit, status: params.status },
    }),

  updateStatus: (id: string, status: CommentStatus) =>
    api.put<CommentRecord>(`/api/comments/${id}`, { status }),

  reply: (id: string, content: string) =>
    api.post<CommentRecord>(`/api/comments/${id}/reply`, { content }),

  delete: (id: string) => api.delete(`/api/comments/${id}`),
};
