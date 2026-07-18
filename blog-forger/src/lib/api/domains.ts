import { api } from "./client";
import type { CreateDomainInput, DomainRecord } from "./types";

export const domainsApi = {
  list: () => api.get<DomainRecord[]>("/api/domains"),

  create: (input: CreateDomainInput) =>
    api.post<DomainRecord>("/api/domains", input),

  verify: (id: string) =>
    api.post<DomainRecord>(`/api/domains/${id}/verify`, {}),

  delete: (id: string) => api.delete(`/api/domains/${id}`),
};
