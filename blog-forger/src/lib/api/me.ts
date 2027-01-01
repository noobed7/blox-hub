import { api } from "./client";
import type { MeResponse } from "./types";

export const meApi = {
  get: () =>
    api.get<MeResponse>("/api/me", { redirectOnUnauthorized: false }),
};
