import { api, ApiError, API_BASE_URL } from "./client";
import type {
  GenerateUploadUrlResponse,
  MediaRecord,
  UpdateMediaInput,
} from "./types";

export const mediaApi = {
  list: () => api.get<MediaRecord[]>("/api/media"),

  updateMetadata: (id: string, input: UpdateMediaInput) =>
    api.put<MediaRecord>(`/api/media/${id}`, input),

  delete: (id: string) =>
    api.delete<{ message: string }>(`/api/media/${id}`),

  /**
   * Two-step upload:
   *   1. POST /api/media/upload-url   → presigned R2 URL + objectKey
   *   2. PUT  uploadUrl  (direct to R2)
   *   3. POST /api/media              → persist metadata, get the MediaRecord
   *
   * Returning the MediaRecord lets callers refresh their list / select the
   * newly uploaded asset immediately.
   */
  upload: async (file: File): Promise<MediaRecord> => {
    const { uploadUrl, objectKey } = await api.post<GenerateUploadUrlResponse>(
      "/api/media/upload-url",
      {
        filename: file.name,
        contentType: file.type,
        size: file.size,
      }
    );

    const r2Response = await fetch(uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file,
    });

    if (!r2Response.ok) {
      throw new ApiError(
        `Upload to storage failed (${r2Response.status})`,
        r2Response.status,
        null
      );
    }

    return api.post<MediaRecord>("/api/media", {
      objectKey,
      filename: file.name,
    });
  },

  /** Best-effort absolute URL for a media item. */
  resolveUrl: (record: MediaRecord) =>
    record.url.startsWith("http") ? record.url : `${API_BASE_URL}${record.url}`,
};
