import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { sharedBlocksApi } from "@/lib/api";
import type { SharedBlockRecord } from "@/lib/api/types";
import type { ComponentType } from "@/components/blog-builder/types";

export const SHARED_BLOCKS_QUERY_KEY = ["shared-blocks"] as const;

export const useSharedBlocks = (options: { enabled?: boolean } = {}) =>
  useQuery<SharedBlockRecord[]>({
    queryKey: SHARED_BLOCKS_QUERY_KEY,
    queryFn: () => sharedBlocksApi.list(),
    ...options,
  });

export const useCreateSharedBlock = () => {
  const qc = useQueryClient();
  return useMutation<
    SharedBlockRecord,
    Error,
    { name: string; type: ComponentType; props: Record<string, unknown> }
  >({
    mutationFn: (input) => sharedBlocksApi.create(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: SHARED_BLOCKS_QUERY_KEY }),
  });
};
