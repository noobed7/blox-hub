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
  /** The collection that blocks naming none of their own list. */
  collection: CollectionRecord;
  entries: EntryRecord[];
  categories: CategoryRecord[];
  /** Further collections that blocks on the page name. */
  others?: CollectionData[];
  components: BlogComponent[];
  selectedEntry?: EntryRecord | null;
  page?: number;
  /** When true (archive templates), query components without an explicit
   *  collection resolve against the current/preview collection. */
  implicit?: boolean;
  /** Category slug of the page being previewed (archive templates). Lists and
   *  grids without their own category filter show only that category, like a
   *  category page on the live site. Popular recipes are never filtered. */
  pageCategory?: string | null;
}

/**
 * Builds a data context from the collection's REAL entries and categories so
 * templates preview exactly what the published page will render — no publishing
 * step required. Query components are filled with actual entries (mirroring the
 * server-side loader), and single-entry bindings read from the selected entry.
 */
/** One collection's data, shaped for the blocks that list it. */
const viewsOf = ({ collection, entries, categories }: CollectionData) => {
  const catsById = new Map(categories.map((c) => [c.id, c]));
  const entryViews = entries.map((e) => toEntryView(collection, e, catsById));
  const categoryViews = categories.map((c) => toCategoryView(collection, c));
  const topViews = categoryViews.filter((v) => !catsById.get(v.id)?.parentId);
  // A category also covers the entries filed under its subcategories.
  const coveredBy = (slug: string) => {
    const ids = new Set(categories.filter((c) => c.slug === slug).map((c) => c.id));
    return new Set(
      categories
        .filter((c) => ids.has(c.id) || (c.parentId && ids.has(c.parentId)))
        .map((c) => c.id)
    );
  };
  const filedUnder = (list: typeof entryViews, slug: string) => {
    const covered = coveredBy(slug);
    return list.filter((e) => e.categories.some((c) => covered.has(c.id)));
  };
  return {
    collection,
    // Lists on the public site only hold published entries.
    listed: entryViews.filter((_, i) => entries[i].status !== "draft"),
    categoryViews,
    topViews,
    filedUnder,
    catsById,
    imageField: imageFieldOf(collection),
  };
};

interface CollectionData {
  collection: CollectionRecord;
  entries: EntryRecord[];
  categories: CategoryRecord[];
}

export const buildLivePreviewContext = ({
  collection,
  entries,
  categories,
  others = [],
  components,
  selectedEntry,
  page = 1,
  implicit = false,
  pageCategory = null,
}: LivePreviewArgs): DataContext => {
  const primary = viewsOf({ collection, entries, categories });
  const sources = new Map(others.map((o) => [o.collection.slug, viewsOf(o)]));
  sources.set(collection.slug, primary);
  const { imageField, catsById } = primary;

  const results: Record<string, QueryResultView> = {};
  const queryComps = flatten(components).filter((c) => isQueryComponent(c.type));

  // A pagination control pages the list it names, else the first list/grid on
  // the page (mirrors the server). That list must paginate too.
  const pageable = new Set(["recipe-grid", "recipe-list"]);
  // "static" (typed by the owner) and "field" (the current entry) blocks are
  // never filled by a query.
  const isStatic = (c: BlogComponent) => ["static", "field"].includes(getBinding(c.props)?.mode ?? "");
  const firstPageable = queryComps.find((c) => pageable.has(c.type) && !isStatic(c));
  const paginationTarget = new Map<string, string | undefined>();
  const paginationTargets = new Set<string>();
  for (const comp of queryComps) {
    if (comp.type !== "pagination") continue;
    const b = getBinding(comp.props);
    if (isStatic(comp) || (b?.mode !== "query" && !implicit)) continue;
    const named = b?.mode === "query" ? b.query?.target : undefined;
    const target =
      named && queryComps.some((c) => c.id === named) ? named : firstPageable?.id;
    paginationTarget.set(comp.id, target);
    if (target) paginationTargets.add(target);
  }

  // First pass: lists / grids / categories (skip pagination).
  for (const comp of queryComps) {
    if (comp.type === "pagination" || isStatic(comp)) continue;
    const binding = getBinding(comp.props);
    const explicit = binding?.mode === "query";
    const q = explicit ? (binding!.query ?? {}) : {};

    // Fill a component when it names a collection, or (archive templates) when
    // it implicitly uses the current one. This mirrors the server so preview == live.
    const source = q.collection
      ? sources.get(q.collection)
      : implicit || explicit ? primary : undefined;
    if (!source) continue;
    const { categoryViews, topViews, filedUnder } = source;

    // Popular recipes use their own "max items"; others use the limit (default 12).
    const maxItems = (comp.props as Record<string, unknown>).maxItems;
    let rawLimit = q.limit;
    if (comp.type === "popular-recipes") {
      rawLimit = typeof maxItems === "number" ? maxItems : (rawLimit ?? 5);
    }
    const limit = rawLimit && rawLimit > 0 ? Math.min(Math.floor(rawLimit), 100) : 12;

    if (comp.type === "category-cards" || comp.type === "category-tags") {
      // Categories: the limit applies only when the owner set one.
      const views = q.includeSubcategories ? categoryViews : topViews;
      const shown = q.limit && q.limit > 0 ? views.slice(0, limit) : views;
      results[comp.id] = {
        entries: [],
        categories: shown,
        page: 1,
        totalPages: 1,
        total: views.length,
        basePath: source.collection.basePath,
        categoryBasePath: source.collection.categoryBasePath,
        imageField: source.imageField,
      };
      continue;
    }

    let list = source.listed;
    if (typeof q.category === "string" && q.category && q.category !== "current") {
      list = filedUnder(list, q.category);
    } else if (
      pageCategory &&
      categoryViews.some((c) => c.slug === pageCategory) &&
      comp.type !== "popular-recipes" &&
      (!q.category || q.category === "current")
    ) {
      list = filedUnder(list, pageCategory);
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
    const paginate = Boolean(q.paginate) || paginationTargets.has(comp.id);
    const offset = paginate ? (page - 1) * limit : 0;
    const paged = list.slice(offset, offset + limit);

    results[comp.id] = {
      entries: paged,
      categories: [],
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      total,
      basePath: source.collection.basePath,
      categoryBasePath: source.collection.categoryBasePath,
      imageField: source.imageField,
    };
  }

  // Second pass: pagination controls mirror their linked list's totals.
  for (const comp of queryComps) {
    if (comp.type !== "pagination") continue;
    const target = paginationTarget.get(comp.id);
    const tgt = target ? results[target] : undefined;
    if (!tgt) continue;
    results[comp.id] = {
      entries: [],
      categories: [],
      page,
      totalPages: tgt.totalPages,
      total: tgt.total,
      basePath: tgt.basePath,
      categoryBasePath: tgt.categoryBasePath,
      imageField: tgt.imageField,
    };
  }

  const activeEntry = selectedEntry ?? entries[0] ?? null;

  return {
    entry: activeEntry ? toEntryView(collection, activeEntry, catsById) : undefined,
    category: pageCategory ? primary.categoryViews.find((c) => c.slug === pageCategory) : undefined,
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
