import { api, API_BASE_URL, ApiError } from "./client";
import type {
  ContactMessageRecord,
  ListContactMessagesResponse,
  ListSubscribersResponse,
} from "./types";

export const contactMessagesApi = {
  list: (params: { page?: number; limit?: number; unread?: boolean } = {}) =>
    api.get<ListContactMessagesResponse>("/api/contact-messages", {
      query: {
        page: params.page,
        limit: params.limit,
        unread: params.unread ? "true" : undefined,
      },
    }),

  setRead: (id: string, isRead: boolean) =>
    api.put<ContactMessageRecord>(`/api/contact-messages/${id}`, { isRead }),

  delete: (id: string) => api.delete(`/api/contact-messages/${id}`),
};

export const subscribersApi = {
  list: (params: { page?: number; limit?: number; search?: string } = {}) =>
    api.get<ListSubscribersResponse>("/api/subscribers", {
      query: { page: params.page, limit: params.limit, search: params.search },
    }),

  delete: (id: string) => api.delete(`/api/subscribers/${id}`),

  /** Downloads all subscribers as CSV (authenticated, so fetched then saved as a blob). */
  exportCsv: async (): Promise<Blob> => {
    const res = await fetch(`${API_BASE_URL}/api/subscribers/export`, {
      credentials: "include",
      headers: { Accept: "text/csv" },
    });
    if (!res.ok) {
      throw new ApiError(res.statusText || "Export failed", res.status, null);
    }
    return res.blob();
  },
};
