import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { quickActionsApi, type QuickAction, type QuickActionsResponse } from "@/lib/api/quickActions";

const KEY = ["quick-actions"] as const;

export const useQuickActions = () =>
  useQuery<QuickActionsResponse>({ queryKey: KEY, queryFn: () => quickActionsApi.get() });

export const useSaveQuickActions = () => {
  const qc = useQueryClient();
  return useMutation<QuickActionsResponse, Error, QuickAction[] | null>({
    mutationFn: (actions) => quickActionsApi.save(actions),
    onSuccess: (data) => qc.setQueryData(KEY, data),
    // A target may have been deleted since the list was loaded.
    onError: () => qc.invalidateQueries({ queryKey: KEY }),
  });
};
