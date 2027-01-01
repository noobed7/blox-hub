import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { domainsApi } from "@/lib/api";
import type { CreateDomainInput, DomainRecord } from "@/lib/api/types";

export const DOMAINS_QUERY_KEYS = {
  all: ["domains"] as const,
  list: () => [...DOMAINS_QUERY_KEYS.all, "list"] as const,
};

export const useDomainsList = () =>
  useQuery<DomainRecord[]>({
    queryKey: DOMAINS_QUERY_KEYS.list(),
    queryFn: () => domainsApi.list(),
  });

export const useCreateDomain = () => {
  const qc = useQueryClient();
  return useMutation<DomainRecord, Error, CreateDomainInput>({
    mutationFn: (input) => domainsApi.create(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: DOMAINS_QUERY_KEYS.all });
    },
  });
};

export const useVerifyDomain = () => {
  const qc = useQueryClient();
  return useMutation<DomainRecord, Error, string>({
    mutationFn: (id) => domainsApi.verify(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: DOMAINS_QUERY_KEYS.all });
    },
  });
};

export const useDeleteDomain = () => {
  const qc = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: (id) => domainsApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: DOMAINS_QUERY_KEYS.all });
    },
  });
};
