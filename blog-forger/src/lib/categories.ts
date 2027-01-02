import type { CategoryRecord } from "@/lib/api/types";

export type NestedCategory = CategoryRecord & {
  /** 1 for a subcategory shown under its parent. */
  depth: 0 | 1;
};

/** Each category followed by its subcategories. One whose parent is not in the list stays top level. */
export const nestCategories = (categories: CategoryRecord[]): NestedCategory[] => {
  const ids = new Set(categories.map((c) => c.id));
  const nested = (c: CategoryRecord) => Boolean(c.parentId && ids.has(c.parentId));
  return categories
    .filter((c) => !nested(c))
    .flatMap((top) => [
      { ...top, depth: 0 as const },
      ...categories.filter((c) => c.parentId === top.id).map((c) => ({ ...c, depth: 1 as const })),
    ]);
};

/** Name for plain dropdowns, indented when it is a subcategory. */
export const categoryOptionLabel = (c: NestedCategory): string =>
  c.depth ? `— ${c.name}` : c.name;
