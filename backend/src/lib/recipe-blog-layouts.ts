import type { BlogComponent } from "@/render/types";
import type { CollectionField } from "@/types/collection";

/**
 * Bulgarian recipe-blog building blocks, shared by two consumers:
 *  - the "Set up recipe blog" action, which stores them as editable pages, and
 *  - the public renderer, which uses them as a built-in layout whenever a
 *    collection has no template page assigned (so recipe URLs never 404).
 *
 * Everything here is plain data; nothing touches the database.
 */

export const RECIPE_COLLECTION = {
    name: "Рецепта",
    namePlural: "Рецепти",
    slug: "recipe",
    basePath: "recipes",
    categoryBasePath: "category",
} as const;

/** Mirrors the entry data written by scripts/import-healthywithdeni.mjs. */
export const RECIPE_FIELDS: CollectionField[] = [
    { key: "image", label: "Снимка", type: "image" },
    { key: "body", label: "Приготвяне", type: "richtext" },
    { key: "prepTime", label: "Време за приготвяне", type: "text" },
    { key: "servings", label: "Порции", type: "text" },
    { key: "ingredients", label: "Продукти", type: "list" },
];

export const HOME_SLUG = "home";
export const ABOUT_SLUG = "about";
export const CONTACTS_SLUG = "contacts";

/** Slug aliases the legacy redirects look for when mapping old static pages. */
export const CONTACT_PAGE_SLUGS = [CONTACTS_SLUG, "contact", "kontakti"];

export type LayoutKind = "archive" | "category" | "entry";

const block = (
    id: string,
    order: number,
    type: BlogComponent["type"],
    props: Record<string, unknown>
): BlogComponent => ({ id, type, props, order });

const sequence = (items: [string, BlogComponent["type"], Record<string, unknown>][]) =>
    items.map(([id, type, props], order) => block(id, order, type, props));

const header = (siteTitle: string): [string, BlogComponent["type"], Record<string, unknown>] => [
    "header",
    "header",
    {
        title: siteTitle,
        showSearch: true,
        navItems: [
            { label: "Начало", link: "/" },
            { label: "Рецепти", link: `/${RECIPE_COLLECTION.basePath}` },
            { label: "За мен", link: `/${ABOUT_SLUG}` },
            { label: "Контакти", link: `/${CONTACTS_SLUG}` },
        ],
    },
];

const footer = (siteTitle: string): [string, BlogComponent["type"], Record<string, unknown>] => [
    "footer",
    "footer",
    {
        copyrightText: `© ${new Date().getFullYear()} ${siteTitle}. Всички права запазени.`,
        showSocialLinks: false,
        showNavigation: true,
        navItems: [
            { label: "Рецепти", link: `/${RECIPE_COLLECTION.basePath}` },
            { label: "За мен", link: `/${ABOUT_SLUG}` },
            { label: "Контакти", link: `/${CONTACTS_SLUG}` },
        ],
    },
];

/** Recipe list with categories and pagination; also used for category pages. */
export const archiveLayout = (siteTitle: string): BlogComponent[] =>
    sequence([
        header(siteTitle),
        ["title", "page-header", { title: RECIPE_COLLECTION.namePlural, description: "", align: "center" }],
        [
            "categories",
            "category-tags",
            {
                style: "pills",
                alignment: "center",
                binding: { mode: "query", query: { limit: 50 } },
            },
        ],
        [
            "grid",
            "recipe-grid",
            {
                columns: 3,
                showCategory: true,
                showExcerpt: true,
                showMeta: false,
                recipes: [],
                binding: {
                    mode: "query",
                    query: { category: "current", limit: 12, paginate: true },
                },
            },
        ],
        [
            "pagination",
            "pagination",
            {
                style: "numbers",
                binding: { mode: "query", query: { target: "grid" } },
            },
        ],
        footer(siteTitle),
    ]);

/** Single recipe: title, meta, image, ingredients, full body and comments. */
export const entryLayout = (siteTitle: string): BlogComponent[] =>
    sequence([
        header(siteTitle),
        [
            "title",
            "page-header",
            {
                title: "",
                description: "",
                align: "left",
                binding: { mode: "field", fields: { title: "title" } },
            },
        ],
        [
            "meta",
            "post-meta",
            {
                showAuthor: false,
                showDate: true,
                showCategory: true,
                binding: { mode: "field" },
            },
        ],
        [
            "image",
            "image-block",
            {
                src: "",
                alt: "",
                size: "large",
                alignment: "center",
                binding: { mode: "field", fields: { src: "image" } },
            },
        ],
        [
            "ingredients",
            "ingredients-list",
            {
                title: "Необходими продукти",
                columns: 1,
                items: [],
                binding: { mode: "field", fields: { items: "ingredients" } },
            },
        ],
        [
            "body",
            "text-block",
            {
                content: "",
                fontSize: "medium",
                maxWidth: "medium",
                binding: { mode: "field", fields: { content: "body" } },
            },
        ],
        ["comments", "comments-section", { title: "Коментари", showAvatar: true }],
        footer(siteTitle),
    ]);

/** Layout used when a collection has no template page of its own. */
export const defaultCollectionLayout = (kind: LayoutKind, siteTitle: string): BlogComponent[] =>
    kind === "entry" ? entryLayout(siteTitle) : archiveLayout(siteTitle);

export const homeLayout = (siteTitle: string): BlogComponent[] =>
    sequence([
        header(siteTitle),
        [
            "hero",
            "hero",
            {
                title: siteTitle,
                subtitle: "Здравословни и вкусни рецепти за всеки ден",
                showSearch: true,
            },
        ],
        ["cat-title", "page-header", { title: "Разгледай по категория", align: "center", size: "xl" }],
        [
            "categories",
            "category-tags",
            {
                style: "pills",
                alignment: "center",
                binding: { mode: "query", query: { collection: RECIPE_COLLECTION.slug, limit: 50 } },
            },
        ],
        ["latest-title", "page-header", { title: "Най-нови рецепти", align: "center", size: "xl" }],
        [
            "grid",
            "recipe-grid",
            {
                columns: 3,
                showCategory: true,
                showExcerpt: true,
                showMeta: false,
                recipes: [],
                binding: {
                    mode: "query",
                    query: { collection: RECIPE_COLLECTION.slug, limit: 9, paginate: true },
                },
            },
        ],
        [
            "pagination",
            "pagination",
            {
                style: "numbers",
                binding: { mode: "query", query: { target: "grid" } },
            },
        ],
        [
            "newsletter",
            "newsletter",
            {
                title: "Получавай новите рецепти на имейл",
                subtitle: "Запиши се и няма да пропуснеш нищо",
                buttonText: "Запиши се",
                placeholder: "Твоят имейл",
            },
        ],
        footer(siteTitle),
    ]);

export const aboutLayout = (siteTitle: string): BlogComponent[] =>
    sequence([
        header(siteTitle),
        ["title", "page-header", { title: "За мен", description: "", align: "center" }],
        [
            "bio",
            "author-bio",
            {
                name: siteTitle,
                bio: "Разкажи накратко коя си и защо готвиш. Редактирай този текст от конструктора на страници.",
                image: "",
                layout: "responsive",
            },
        ],
        footer(siteTitle),
    ]);

export const contactsLayout = (siteTitle: string): BlogComponent[] =>
    sequence([
        header(siteTitle),
        ["title", "page-header", { title: "Контакти", description: "", align: "center" }],
        [
            "form",
            "contact-form",
            {
                title: "Пиши ми",
                subtitle: "Имаш въпрос или предложение? Изпрати ми съобщение.",
                buttonText: "Изпрати",
                showSubject: true,
            },
        ],
        footer(siteTitle),
    ]);
