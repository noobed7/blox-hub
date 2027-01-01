import { useMutation, useQueryClient } from "@tanstack/react-query";
import { setupApi, type RecipeBlogSetupResult } from "@/lib/api/setup";

export const useRecipeBlogSetup = () => {
  const qc = useQueryClient();
  return useMutation<RecipeBlogSetupResult, Error, void>({
    mutationFn: () => setupApi.recipeBlog(),
    onSuccess: () => {
      // Collections, pages and settings may all have changed.
      qc.invalidateQueries();
    },
  });
};
