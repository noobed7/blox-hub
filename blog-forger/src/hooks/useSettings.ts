import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { settingsApi } from "@/lib/api";
import type { SettingsResponse, UpdateSettingsInput } from "@/lib/api/types";

export const SETTINGS_QUERY_KEYS = {
  all: ["settings"] as const,
  detail: () => [...SETTINGS_QUERY_KEYS.all, "detail"] as const,
};

export const useSettings = () =>
  useQuery<SettingsResponse>({
    queryKey: SETTINGS_QUERY_KEYS.detail(),
    queryFn: () => settingsApi.get(),
  });

export const useUpdateSettings = () => {
  const qc = useQueryClient();
  return useMutation<SettingsResponse, Error, UpdateSettingsInput>({
    mutationFn: (input) => settingsApi.update(input),
    onSuccess: (data) => {
      qc.setQueryData(SETTINGS_QUERY_KEYS.detail(), data);
    },
  });
};
