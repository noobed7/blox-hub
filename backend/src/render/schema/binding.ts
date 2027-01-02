import type { ComponentType } from "../types";
import { normalizeRecipe } from "@/types/recipe";
import { formatMinutes } from "@/lib/recipe-format";
import { formatDate, t, type PublicI18n } from "../i18n";

/**
 * Data-binding model (mirror of the admin builder's schema/binding.ts). A
 * component prop bag may carry an optional `binding` describing where its
 * content comes from: `static`, `field` (current entry), or `query` (a list).
 */
export type BindingMode = "static" | "field" | "query";

export interface BindingQuery {
    collection?: string;
    category?: "current" | string | null;
    /** Category blocks list top-level categories unless this is set. */
    includeSubcategories?: boolean;
    limit?: number;
    orderBy?: "publishedOn" | "title";
    order?: "asc" | "desc";
    paginate?: boolean;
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

export type BindAccept = "scalar" | "image" | "list";

export interface BindTarget {
    prop: string;
    label: string;
    accepts: BindAccept;
}

/** Per-component bindable props (mirror of the admin builder registry). */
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

export const BINDABLE_COMPONENTS: ComponentType[] = [
    ...(Object.keys(BINDABLE_TARGETS) as ComponentType[]),
    "post-meta",
];

export const QUERY_COMPONENTS: ComponentType[] = [
    "recipe-grid",
    "recipe-list",
    "category-cards",
    "category-tags",
    "popular-recipes",
    "pagination",
];

export const isBindable = (type: ComponentType): boolean =>
    Boolean(BINDABLE_TARGETS[type]) || type === "post-meta";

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
    results?: Record<string, QueryResultView>;
    /** Tenant language/timezone/date format for localised output. */
    i18n?: PublicI18n;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
    typeof v === "object" && v !== null && !Array.isArray(v);

export const formatEntryDate = (iso: string | null, i18n?: PublicI18n): string =>
    formatDate(iso, i18n);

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

const recipeCardMeta = (data: Record<string, unknown>, i18n?: PublicI18n) => {
    const r = normalizeRecipe(data.recipe);
    const fmt = (m: number | null | undefined) =>
        m ? formatMinutes(m, t(i18n, "recipeHours"), t(i18n, "recipeMinutes")) : "";
    return {
        prepTime: fmt(r?.prepMinutes),
        cookTime: fmt(r?.cookMinutes),
        servings: r?.servings ?? "",
    };
};

const entryToRecipe = (
    entry: DataEntryView,
    imageField: string,
    i18n?: PublicI18n,
    paths?: { basePath?: string; categoryBasePath?: string }
) => ({
    id: entry.id,
    title: entry.title,
    excerpt: entry.excerpt ?? "",
    image: entryImage(entry, imageField),
    category: entry.categories[0]?.name ?? "",
    /** Every category of the entry, each linked to its category page. */
    categories: entry.categories.map((c) => ({
        name: c.name,
        link: paths?.basePath && paths.categoryBasePath ? `/${paths.basePath}/${paths.categoryBasePath}/${c.slug}` : "",
    })),
    author: i18n?.authorName ?? "",
    authorPrefix: t(i18n, "writtenBy"),
    ...recipeCardMeta(entry.data, i18n),
    date: formatEntryDate(entry.publishedOn, i18n),
    link: entry.url,
});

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

const coerceScalar = (v: unknown, i18n?: PublicI18n): string =>
    typeof v === "boolean" ? t(i18n, v ? "yes" : "no") : String(v);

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

/** Author, date and every category (each linked) of the entry being shown. */
const fillPostMeta = (base: Record<string, unknown>, ctx: DataContext): Record<string, unknown> => {
    const entry = ctx.entry!;
    const meta = { ...base };
    if (entry.publishedOn) meta.date = formatEntryDate(entry.publishedOn, ctx.i18n);
    if (ctx.i18n?.authorName) meta.author = ctx.i18n.authorName;
    if (!meta.authorPrefix) meta.authorPrefix = t(ctx.i18n, "writtenBy");
    const { basePath, categoryBasePath } = ctx.collection ?? {};
    meta.categories = entry.categories.map((c) => ({
        name: c.name,
        link: basePath && categoryBasePath ? `/${basePath}/${categoryBasePath}/${c.slug}` : "",
    }));
    return meta;
};

export function applyBinding(
    component: { id: string; type: ComponentType; props: Record<string, unknown> },
    ctx: DataContext | undefined
): Record<string, unknown> {
    const binding = getBinding(component.props);

    // Post meta fills itself from the entry being shown, with no setup needed
    // (unless it was explicitly set to static).
    if (component.type === "post-meta" && ctx?.entry && binding?.mode !== "static") {
        return fillPostMeta(component.props, ctx);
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

    const props = { ...component.props };

    if (binding.mode === "field" && ctx.entry && component.type === "recipe-details") {
        const recipe = normalizeRecipe(ctx.entry.data.recipe);
        if (recipe) props.recipe = recipe;
        else delete props.recipe;
        return props;
    }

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
                setDeep(target, t.prop, coerceScalar(v, ctx.i18n));
            }
        }
        if (component.type === "image-block" && map.src && !props.alt) {
            props.alt = entry.title;
        }
        return props;
    }

    if (binding.mode === "query") {
        const result = ctx.results?.[component.id];
        if (!result) return props;
        const imageField =
            binding.query?.imageField ?? result.imageField ?? ctx.collection?.imageField ?? "image";
        switch (component.type) {
            case "recipe-grid":
            case "recipe-list":
                props.recipes = result.entries.map((e) => entryToRecipe(e, imageField, ctx.i18n, result));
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
