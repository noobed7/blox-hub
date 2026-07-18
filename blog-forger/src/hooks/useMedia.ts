import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { mediaApi } from "@/lib/api";
import type { MediaRecord, UpdateMediaInput } from "@/lib/api/types";

export const MEDIA_QUERY_KEYS = {
  all: ["media"] as const,
  list: () => [...MEDIA_QUERY_KEYS.all, "list"] as const,
};

export const useMediaList = () =>
  useQuery<MediaRecord[]>({
    queryKey: MEDIA_QUERY_KEYS.list(),
    queryFn: () => mediaApi.list(),
  });

export const useUploadMedia = () => {
  const qc = useQueryClient();
  return useMutation<MediaRecord, Error, File>({
    mutationFn: (file) => mediaApi.upload(file),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: MEDIA_QUERY_KEYS.all });
    },
  });
};

export const useUpdateMedia = () => {
  const qc = useQueryClient();
  return useMutation<MediaRecord, Error, { id: string; input: UpdateMediaInput }>({
    mutationFn: ({ id, input }) => mediaApi.updateMetadata(id, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: MEDIA_QUERY_KEYS.all });
    },
  });
};

export const useDeleteMedia = () => {
  const qc = useQueryClient();
  return useMutation<{ message: string }, Error, string>({
    mutationFn: (id) => mediaApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: MEDIA_QUERY_KEYS.all });
    },
  });
};
