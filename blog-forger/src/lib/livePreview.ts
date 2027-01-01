import type {
  CategoryRecord,
  CollectionRecord,
  EntryRecord,
} from "@/lib/api/types";
import type { BlogComponent } from "@/components/blog-builder/types";
import {
  getBinding,
  isQueryComponent,
  type DataCategoryView,
  type DataContext,
  type DataEntryView,
  type QueryResultView,
} from "@/components/blog-builder/schema";

const imageFieldOf = (collection: CollectionRecord): string =>
  collection.fields.find((f) => f.type === "image")?.key ?? "image";

const entryUrl = (collection: CollectionRecord, slug: string): string =>
  `/${collection.basePath}/${slug}`;

const categoryUrl = (collection: CollectionRecord, slug: string): string =>
  `/${collection.basePath}/${collection.categoryBasePath}/${slug}`;

const toEntryView = (
  collection: CollectionRecord,
  entry: EntryRecord,
  catsById: Map<string, CategoryRecord>
): DataEntryView => ({
  id: entry.id,
  slug: entry.slug,
  title: entry.title,
  excerpt: entry.excerpt,
  data: entry.data ?? {},
  categories: entry.categoryIds
    .map((id) => catsById.get(id))
    .filter((c): c is CategoryRecord => Boolean(c))
    .map((c) => ({ id: c.id, slug: c.slug, name: c.name })),
  publishedOn: entry.publishedOn,
  url: entryUrl(collection, entry.slug),
});

const toCategoryView = (
  collection: CollectionRecord,
  category: CategoryRecord
): DataCategoryView => ({
  id: category.id,
  slug: category.slug,
  name: category.name,
  description: category.description,
  image: category.image,
  url: categoryUrl(collection, category.slug),
});

/** Flatten top-level components plus two-column zones. */
const flatten = (components: BlogComponent[]): BlogComponent[] => {
  const out: BlogComponent[] = [];
  for (const c of components) {
    out.push(c);
    if (c.type === "two-column-layout") {
      const left = (c.props.leftContent as BlogComponent[]) ?? [];
      const right = (c.props.rightContent as BlogComponent[]) ?? [];
      out.push(...flatten(left), ...flatten(right));
    }
  }
  return out;
};

interface LivePreviewArgs {
  collection: CollectionRecord;
  entries: EntryRecord[];
  categories: CategoryRecord[];
  components: BlogComponent[];
  selectedEntry?: EntryRecord | null;
  page?: number;
  /** When true (archive templates), query components without an explicit
   *  collection resolve against the current/preview collection. */
  implicit?: boolean;
}

/**
 * Builds a data context from the collection's REAL entries and categories so
 * templates preview exactly what the published page will render — no publishing
 * step required. Query components are filled with actual entries (mirroring the
 * server-side loader), and single-entry bindings read from the selected entry.
 */
export const buildLivePreviewContext = ({
  collection,
  entries,
  categories,
  components,
  selectedEntry,
  page = 1,
  implicit = false,
}: LivePreviewArgs): DataContext => {
  const imageField = imageFieldOf(collection);
  const catsById = new Map(categories.map((c) => [c.id, c]));
  const entryViews = entries.map((e) => toEntryView(collection, e, catsById));
  const categoryViews = categories.map((c) => toCategoryView(collection, c));

  const results: Record<string, QueryResultView> = {};
  const queryComps = flatten(components).filter((c) => isQueryComponent(c.type));

  // Lists driven by a linked pagination control must paginate too.
  const paginationTargets = new Set<string>();
  for (const comp of queryComps) {
    if (comp.type !== "pagination") continue;
    const b = getBinding(comp.props);
    const targetId = b?.mode === "query" ? b.query?.target : undefined;
    if (targetId) paginationTargets.add(targetId);
  }

  // First pass: lists / grids / categories (skip pagination).
  for (const comp of queryComps) {
    if (comp.type === "pagination") continue;
    const binding = getBinding(comp.props);
    const explicit = binding?.mode === "query";
    const q = explicit ? (binding!.query ?? {}) : {};

    // We only hold data for `collection`. Fill a component when it explicitly
    // targets this collection, or (archive templates) when it implicitly uses
    // the current collection. This mirrors the server so preview == live.
    const usesCurrent = implicit && (!explicit || !q.collection);
    const appliesToThis = q.collection === collection.slug || usesCurrent;
    if (!appliesToThis) continue;

    if (comp.type === "category-cards" || comp.type === "category-tags") {
      results[comp.id] = {
        entries: [],
        categories: categoryViews,
        page: 1,
        totalPages: 1,
        total: categoryViews.length,
        basePath: collection.basePath,
        categoryBasePath: collection.categoryBasePath,
        imageField,
      };
      continue;
    }

    let list = entryViews;
    if (typeof q.category === "string" && q.category && q.category !== "current") {
      list = list.filter((e) => e.categories.some((c) => c.slug === q.category));
    }

    const orderBy = q.orderBy ?? "publishedOn";
    const dir = q.order ?? "desc";
    list = [...list].sort((a, b) => {
      const av = orderBy === "title" ? a.title : (a.publishedOn ?? "");
      const bv = orderBy === "title" ? b.title : (b.publishedOn ?? "");
      if (av === bv) return 0;
      const cmp = av < bv ? -1 : 1;
      return dir === "asc" ? cmp : -cmp;
    });

    const total = list.length;
    const limit = q.limit && q.limit > 0 ? q.limit : 12;
    const paginate = Boolean(q.paginate) || paginationTargets.has(comp.id);
    const offset = paginate ? (page - 1) * limit : 0;
    const paged = list.slice(offset, offset + limit);

    results[comp.id] = {
      entries: paged,
      categories: [],
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      total,
      basePath: collection.basePath,
      categoryBasePath: collection.categoryBasePath,
      imageField,
    };
  }

  // Second pass: pagination controls mirror their linked list's totals.
  for (const comp of queryComps) {
    if (comp.type !== "pagination") continue;
    const binding = getBinding(comp.props);
    if (binding?.mode !== "query") continue;
    const q = binding.query ?? {};
    const tgt = q.target ? results[q.target] : undefined;
    if (!tgt) continue;
    results[comp.id] = {
      entries: [],
      categories: [],
      page,
      totalPages: tgt.totalPages,
      total: tgt.total,
      basePath: tgt.basePath,
      categoryBasePath: tgt.categoryBasePath,
      imageField,
    };
  }

  const activeEntry = selectedEntry ?? entries[0] ?? null;

  return {
    entry: activeEntry ? toEntryView(collection, activeEntry, catsById) : undefined,
    collection: {
      slug: collection.slug,
      name: collection.name,
      namePlural: collection.namePlural,
      basePath: collection.basePath,
      categoryBasePath: collection.categoryBasePath,
      imageField,
    },
    page,
    results,
  };
};
