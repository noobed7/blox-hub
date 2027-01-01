import { useQuery } from "@tanstack/react-query";
import { meApi, ApiError } from "@/lib/api";

export const ME_QUERY_KEY = ["me"] as const;

export const useMe = () =>
  useQuery({
    queryKey: ME_QUERY_KEY,
    queryFn: () => meApi.get(),
    retry: (failureCount, error) => {
      if (error instanceof ApiError && error.status === 401) return false;
      return failureCount < 2;
    },
    staleTime: 60_000,
  });
