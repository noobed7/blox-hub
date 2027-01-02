import { api } from "./client";
import type { SettingsResponse, UpdateSettingsInput } from "./types";

export const settingsApi = {
  get: () => api.get<SettingsResponse>("/api/settings"),

  update: (input: UpdateSettingsInput) =>
    api.put<SettingsResponse>("/api/settings", input),

  discardDesignDraft: () => api.delete<SettingsResponse>("/api/settings/design-draft"),
};
