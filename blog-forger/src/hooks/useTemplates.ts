import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { templatesApi } from "@/lib/api/templates";
import type { SavedTemplate } from "@/lib/api/types";
import type { BlogComponent } from "@/components/blog-builder/types";

export const TEMPLATES_QUERY_KEY = ["templates"] as const;

export const useTemplates = () =>
  useQuery<SavedTemplate[]>({ queryKey: TEMPLATES_QUERY_KEY, queryFn: () => templatesApi.list() });

const useRefresh = () => {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: TEMPLATES_QUERY_KEY });
};

export const useCreateTemplate = () => {
  const onSuccess = useRefresh();
  return useMutation<SavedTemplate, Error, Parameters<typeof templatesApi.create>[0]>({
    mutationFn: templatesApi.create,
    onSuccess,
  });
};

export const useUpdateTemplate = () => {
  const onSuccess = useRefresh();
  return useMutation<SavedTemplate, Error, { id: string; components: BlogComponent[] }>({
    mutationFn: ({ id, components }) => templatesApi.update(id, components),
    onSuccess,
  });
};

export const useDeleteTemplate = () => {
  const onSuccess = useRefresh();
  return useMutation<void, Error, string>({ mutationFn: templatesApi.delete, onSuccess });
};
