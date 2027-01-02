import type { ComponentType } from "../types";
import { normalizeRecipe } from "@/lib/recipe";

/**
 * Data-binding model. A component prop bag may carry an optional `binding`
 * describing where its content comes from:
 *  - `static` (default): the props authored in the builder are used as-is.
 *  - `field`: a field-bindable component reads a value from the current entry.
 *  - `query`: a query component is filled from a list of entries/categories.
 */
export type BindingMode = "static" | "field" | "query";

export interface BindingQuery {
    /** Collection slug; undefined means "the current archive's collection". */
    collection?: string;
    /** "current" = the category being viewed; a slug; or null = no filter. */
    category?: "current" | string | null;
    /** Category blocks list top-level categories unless this is set. */
    includeSubcategories?: boolean;
    limit?: number;
    orderBy?: "publishedOn" | "title";
    order?: "asc" | "desc";
    /** When true, a `pagination` component uses this query's page count. */
    paginate?: boolean;
    /** Entry data key used as the card image (defaults to "image"). */
    imageField?: string;
    /** Pagination only: the id of the list/grid component this control pages. */
    target?: string;
}

export interface Binding {
    mode: BindingMode;
    /** Legacy single-field binding (entry field key or "title" | "excerpt"). */
    field?: string;
    /** Per-prop field binding: component prop -> entry field key. */
    fields?: Record<string, string>;
    query?: BindingQuery;
}

/** What kind of entry field a component prop can accept. */
export type BindAccept = "scalar" | "image" | "list";

export interface BindTarget {
    /** The component prop this binding writes to. */
    prop: string;
    label: string;
    accepts: BindAccept;
}

/**
 * Per-component bindable props. Each listed prop can be driven by a matching
 * entry field, so every content component exposes a dynamic data source and
 * every collection field type has at least one place it can render.
 */
export const BINDABLE_TARGETS: Partial<Record<ComponentType, BindTarget[]>> = {
    "page-header": [
        { prop: "title", label: "Title", accepts: "scalar" },
        { prop: "description", label: "Description", accepts: "scalar" },
    ],
    "text-block": [{ prop: "content", label: "Content", accepts: "scalar" }],
    "image-block": [
        { prop: "src", label: "Image", accepts: "image" },
        { prop: "caption", label: "Caption", accepts: "scalar" },
        { prop: "alt", label: "Alt text", accepts: "scalar" },
    ],
    "ingredients-list": [{ prop: "items", label: "List items", accepts: "list" }],
    hero: [
        { prop: "title", label: "Title", accepts: "scalar" },
        { prop: "subtitle", label: "Subtitle", accepts: "scalar" },
        { prop: "backgroundImage", label: "Background image", accepts: "image" },
    ],
    header: [
        { prop: "title", label: "Title", accepts: "scalar" },
        { prop: "logo", label: "Logo", accepts: "image" },
    ],
    "announcement-bar": [{ prop: "text", label: "Text", accepts: "scalar" }],
    newsletter: [
        { prop: "title", label: "Title", accepts: "scalar" },
        { prop: "subtitle", label: "Subtitle", accepts: "scalar" },
    ],
    "author-bio": [
        { prop: "name", label: "Name", accepts: "scalar" },
        { prop: "bio", label: "Bio", accepts: "scalar" },
        { prop: "image", label: "Image", accepts: "image" },
    ],
    // Field binding of a grid fills its first item from the current entry.
    "recipe-grid": [
        { prop: "title", label: "Title", accepts: "scalar" },
        { prop: "excerpt", label: "Excerpt", accepts: "scalar" },
        { prop: "image", label: "Image", accepts: "image" },
    ],
};

export const getBindTargets = (type: ComponentType): BindTarget[] =>
    BINDABLE_TARGETS[type] ?? [];

/** Components that can read value(s) from the current entry. */
export const BINDABLE_COMPONENTS: ComponentType[] = [
    ...(Object.keys(BINDABLE_TARGETS) as ComponentType[]),
    "post-meta",
    "recipe-details",
];

/** Components that render a list produced by a query. */
export const QUERY_COMPONENTS: ComponentType[] = [
    "recipe-grid",
    "recipe-list",
    "category-cards",
    "category-tags",
    "popular-recipes",
    "pagination",
];

export const isBindable = (type: ComponentType): boolean =>
    Boolean(BINDABLE_TARGETS[type]) || type === "post-meta" || type === "recipe-details";

export const isQueryComponent = (type: ComponentType): boolean =>
    QUERY_COMPONENTS.includes(type);

export const getBinding = (
    props: Record<string, unknown> | undefined
): Binding | undefined => {
    const binding = props?.binding;
    if (binding && typeof binding === "object" && "mode" in binding) {
        return binding as Binding;
    }
    return undefined;
};

// --- data context (threaded through the renderer / builder preview) ---

export interface DataEntryView {
    id: string;
    slug: string;
    title: string;
    excerpt: string | null;
    data: Record<string, unknown>;
    categories: { id: string; slug: string; name: string }[];
    publishedOn: string | null;
    url: string;
}

export interface DataCategoryView {
    id: string;
    slug: string;
    name: string;
    description: string | null;
    image: string | null;
    url: string;
}

export interface QueryResultView {
    entries: DataEntryView[];
    categories: DataCategoryView[];
    page: number;
    totalPages: number;
    total: number;
    basePath: string;
    categoryBasePath: string;
    /** The entry field key that holds the image for this collection. */
    imageField?: string;
}

export interface DataContext {
    entry?: DataEntryView;
    category?: DataCategoryView;
    collection?: {
        slug: string;
        name: string;
        namePlural: string;
        basePath: string;
        categoryBasePath: string;
        imageField?: string;
    };
    page?: number;
    /** The blog's author, shown in card bylines as on the public page. */
    authorName?: string;
    /** Prefetched query results, keyed by component id. */
    results?: Record<string, QueryResultView>;
}

/** Whether visitors of the page shown do not get this block. */
export const isLeftOut = (props: Record<string, unknown>, ctx: DataContext | undefined): boolean =>
    props.hidden === true || (props.hideOnCategory === true && Boolean(ctx?.category));

const isRecord = (v: unknown): v is Record<string, unknown> =>
    typeof v === "object" && v !== null && !Array.isArray(v);

export const formatEntryDate = (iso: string | null): string => {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
    }).format(d);
};

const fieldValue = (entry: DataEntryView, field?: string): unknown => {
    if (!field) return undefined;
    if (field === "title") return entry.title;
    if (field === "excerpt") return entry.excerpt;
    return entry.data[field];
};

const looksLikeImage = (v: unknown): v is string =>
    typeof v === "string" && /^(https?:\/\/|\/|data:image\/)/.test(v);

/** Resolve an entry's image: prefer the configured field, then a conventional
 *  `image` key, then the first value that looks like an image URL/path. */
const entryImage = (entry: DataEntryView, imageField: string): string => {
    const direct = entry.data[imageField] ?? entry.data.image;
    if (looksLikeImage(direct)) return direct;
    for (const v of Object.values(entry.data)) {
        if (looksLikeImage(v)) return v;
    }
    return "";
};

const minutesText = (m: number | null | undefined): string => {
    if (!m) return "";
    return m >= 60 ? `${Math.floor(m / 60)} ч${m % 60 ? ` ${m % 60} мин` : ""}` : `${m} мин`;
};

const entryToRecipe = (entry: DataEntryView, imageField: string, authorName = "") => {
  const recipe = normalizeRecipe(entry.data.recipe);
  return {
    id: entry.id,
    title: entry.title,
    excerpt: entry.excerpt ?? "",
    image: entryImage(entry, imageField),
    category: entry.categories[0]?.name ?? "",
    prepTime: minutesText(recipe?.prepMinutes),
    cookTime: minutesText(recipe?.cookMinutes),
    servings: recipe?.servings ?? "",
    author: authorName,
    date: formatEntryDate(entry.publishedOn),
    link: entry.url,
  };
};

const categoryToCard = (cat: DataCategoryView) => ({
    name: cat.name,
    image: cat.image ?? "",
    link: cat.url,
    description: cat.description ?? "",
});

const categoryToTag = (cat: DataCategoryView) => ({
    label: cat.name,
    link: cat.url,
});

/** Coerce any scalar entry value into a display string. */
const coerceScalar = (v: unknown): string =>
    typeof v === "boolean" ? (v ? "Yes" : "No") : String(v);

/** Normalize a list field value into the { text } item shape components expect. */
const toListItems = (v: unknown): { text: string }[] | undefined =>
    Array.isArray(v)
        ? v.map((it) =>
              typeof it === "string"
                  ? { text: it }
                  : isRecord(it)
                    ? { text: String(it.text ?? it.value ?? Object.values(it)[0] ?? "") }
                    : { text: String(it) }
          )
        : undefined;

/** Set a possibly-nested prop (e.g. "recipe.image"), cloning along the path. */
const setDeep = (obj: Record<string, unknown>, path: string, value: unknown) => {
    const parts = path.split(".");
    let cursor = obj;
    for (let i = 0; i < parts.length - 1; i++) {
        const key = parts[i];
        const child = cursor[key];
        cursor[key] = isRecord(child) ? { ...child } : {};
        cursor = cursor[key] as Record<string, unknown>;
    }
    cursor[parts[parts.length - 1]] = value;
};

/**
 * Produces the final props for a component by applying its binding against the
 * data context. Returns the original props unchanged for static bindings or
 * when the required context is missing (e.g. builder preview without results).
 */
export function applyBinding(
    component: { id: string; type: ComponentType; props: Record<string, unknown> },
    ctx: DataContext | undefined
): Record<string, unknown> {
    const binding = getBinding(component.props);

    // Post meta fills itself from the entry being shown, with no setup needed
    // (unless it was explicitly set to static).
    if (component.type === "post-meta" && ctx?.entry && binding?.mode !== "static") {
        const meta = { ...component.props };
        if (ctx.entry.publishedOn) meta.date = formatEntryDate(ctx.entry.publishedOn);
        if (ctx.authorName) meta.author = ctx.authorName;
        const { basePath, categoryBasePath } = ctx.collection ?? {};
        meta.categories = ctx.entry.categories.map((c) => ({
            name: c.name,
            link: basePath && categoryBasePath ? `/${basePath}/${categoryBasePath}/${c.slug}` : "",
        }));
        return meta;
    }

    // A page heading can show the name of the category being browsed.
    if (component.type === "page-header" && component.props.fromCategory === true && ctx?.category) {
        return {
            ...component.props,
            title: ctx.category.name,
            description: component.props.description || ctx.category.description || "",
        };
    }

    if (!binding || binding.mode === "static" || !ctx) {
        return component.props;
    }

    // The recipe block takes the entry's whole recipe; there is no field mapping.
    if (component.type === "recipe-details") {
        if (binding.mode !== "field" || !ctx.entry) return component.props;
        const { recipe: _r, ...rest } = component.props;
        return { ...rest, recipe: normalizeRecipe(ctx.entry.data.recipe) ?? undefined };
    }

    const props = { ...component.props };

    // Field-bound components read one or more values from the current entry.
    if (binding.mode === "field" && ctx.entry) {
        const entry = ctx.entry;
        // A grid takes the values as its single item.
        const grid = component.type === "recipe-grid";
        const target: Record<string, unknown> = grid
          ? { ...((props.recipes as Record<string, unknown>[] | undefined)?.[0] ?? {}) }
          : props;
        if (grid) props.recipes = [target];
        const targets = getBindTargets(component.type);
        const map: Record<string, string> = { ...(binding.fields ?? {}) };
        // Back-compat: an old single `field` binding maps to the first target.
        if (binding.field && targets[0] && map[targets[0].prop] === undefined) {
            map[targets[0].prop] = binding.field;
        }
        for (const t of targets) {
            const fieldKey = map[t.prop];
            if (!fieldKey) continue;
            const v = fieldValue(entry, fieldKey);
            if (v == null) continue;
            if (t.accepts === "list") {
                const items = toListItems(v);
                if (items) setDeep(target, t.prop, items);
            } else if (t.accepts === "image") {
                setDeep(target, t.prop, typeof v === "string" ? v : String(v));
            } else {
                setDeep(target, t.prop, coerceScalar(v));
            }
        }
        if (component.type === "image-block" && map.src && !props.alt) {
            props.alt = entry.title;
        }
        return props;
    }

    // Query components are filled from prefetched results (SSR). In the builder
    // there are no results, so the authored sample content stays visible.
    if (binding.mode === "query") {
        const result = ctx.results?.[component.id];
        if (!result) return props;
        const imageField =
            binding.query?.imageField ?? result.imageField ?? ctx.collection?.imageField ?? "image";
        switch (component.type) {
            case "recipe-grid":
            case "recipe-list":
                props.recipes = result.entries.map((e) => entryToRecipe(e, imageField, ctx.authorName));
                break;
            case "popular-recipes":
                props.recipes = result.entries.map((e) => ({
                    id: e.id,
                    title: e.title,
                    image: entryImage(e, imageField),
                    link: e.url,
                }));
                break;
            case "category-cards":
                props.categories = result.categories.map(categoryToCard);
                break;
            case "category-tags":
                props.tags = result.categories.map(categoryToTag);
                break;
            case "pagination":
                props.currentPage = result.page;
                props.totalPages = result.totalPages;
                break;
        }
        return props;
    }

    return props;
}
