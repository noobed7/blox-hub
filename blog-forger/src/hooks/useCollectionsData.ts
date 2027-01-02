import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import { categoriesApi, collectionsApi } from "@/lib/api";
import type { CategoryRecord, CollectionRecord, EntryRecord } from "@/lib/api/types";
import { CATEGORIES_QUERY_KEYS } from "./useCategories";
import { ENTRIES_QUERY_KEYS } from "./useEntries";

export interface LoadedCollection {
  collection: CollectionRecord;
  entries: EntryRecord[];
  categories: CategoryRecord[];
}

const PARAMS = { page: 1, limit: 50 };

/** Entries and categories of several collections; one is listed once both arrived. */
export const useCollectionsData = (collections: CollectionRecord[]): LoadedCollection[] => {
  const entries = useQueries({
    queries: collections.map((c) => ({
      queryKey: ENTRIES_QUERY_KEYS.list(c.id, PARAMS),
      queryFn: () => collectionsApi.listEntries(c.id, PARAMS),
    })),
  });
  const categories = useQueries({
    queries: collections.map((c) => ({
      queryKey: CATEGORIES_QUERY_KEYS.list(c.id),
      queryFn: () => categoriesApi.list(c.id),
    })),
  });
  // The result only changes when an answer does.
  const stamp = [...entries, ...categories].map((q) => q.dataUpdatedAt).join();
  return useMemo(
    () =>
      collections.flatMap((collection, i) => {
        const found = entries[i]?.data?.entries;
        const cats = categories[i]?.data;
        return found && cats ? [{ collection, entries: found, categories: cats }] : [];
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [collections, stamp]
  );
};
