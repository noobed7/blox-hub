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

/** The recipe field definition: one place for ingredients, steps, times, notes. */
export const RECIPE_FIELD: CollectionField = { key: "recipe", label: "Рецепта", type: "recipe" };

/** Fields of a newly created recipe collection. Old entries that still hold
 *  body / ingredients / prepTime / servings are read through a fallback. */
export const RECIPE_FIELDS: CollectionField[] = [
    { key: "image", label: "Снимка", type: "image" },
    RECIPE_FIELD,
];

/** The single block that shows everything a recipe holds. */
export const recipeDetailsProps = (): Record<string, unknown> => ({
    ingredientsTitle: "",
    stepsTitle: "",
    notesTitle: "",
    showTimes: true,
    binding: { mode: "field" },
});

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

/** Styled blocks lifted from an existing page (usually the home page) so the
 *  standard recipe pages match the rest of the site. */
export type StyledBlocks = Partial<
    Record<"header" | "footer" | "announcement-bar" | "newsletter", BlogComponent>
>;

type Item = [string, BlogComponent["type"], Record<string, unknown>];

const newsletterItem = (): Item => [
    "newsletter",
    "newsletter",
    {
        title: "Получавай новите рецепти на имейл",
        subtitle: "Запиши се и няма да пропуснеш нищо",
        buttonText: "Запиши се",
        placeholder: "Твоят имейл",
    },
];

/** Builds the block list, substituting lifted styled blocks for the defaults. */
const assemble = (
    siteTitle: string,
    styled: StyledBlocks | undefined,
    build: (slots: { header: Item | BlogComponent; footer: Item | BlogComponent; newsletter: Item | BlogComponent }) => (Item | BlogComponent)[]
): BlogComponent[] => {
    const out: BlogComponent[] = [];
    const push = (x: Item | BlogComponent) => {
        out.push(Array.isArray(x) ? block(x[0], out.length, x[1], x[2]) : { ...x, order: out.length });
    };
    const announcement = styled?.["announcement-bar"];
    const items = build({
        header: styled?.header ?? header(siteTitle),
        footer: styled?.footer ?? footer(siteTitle),
        newsletter: styled?.newsletter ?? newsletterItem(),
    });
    // Announcement bar sits above the header when the site has one.
    if (announcement) push(announcement);
    items.forEach(push);
    return out;
};

const popularItem = (): Item => [
    "popular",
    "popular-recipes",
    {
        title: "Популярни рецепти",
        maxItems: 5,
        showThumbnails: true,
        recipes: [],
        binding: { mode: "query", query: { collection: RECIPE_COLLECTION.slug, limit: 5 } },
    },
];

const aboutItem = (siteTitle: string): Item => [
    "about",
    "author-bio",
    {
        name: siteTitle,
        bio: "Разкажи накратко коя си и защо готвиш. Редактирай този текст от конструктора на страници.",
        image: "",
        layout: "vertical", alignment: "center",
    },
];

const column = (
    id: string,
    left: Item[],
    right: Item[],
    leftWidth = 70
): Item => [
    id,
    "two-column-layout",
    {
        leftWidth,
        rightWidth: 100 - leftWidth,
        gap: 40,
        reverseOnMobile: false,
        leftContent: left.map(([cid, type, props], order) => block(cid, order, type, props)),
        rightContent: right.map(([cid, type, props], order) => block(cid, order, type, props)),
    },
];

/**
 * The one recipe list page: all recipes with categories, paginated. On category
 * URLs the recipe grid filters to that category (popular recipes never do).
 */
export const archiveLayout = (siteTitle: string, styled?: StyledBlocks): BlogComponent[] =>
    assemble(siteTitle, styled, (s) => [
        s.header,
        [
            "title",
            "page-header",
            { title: RECIPE_COLLECTION.namePlural, description: "", align: "center", fromCategory: true },
        ],
        [
            "tiles",
            "category-cards",
            { binding: { mode: "query", query: { limit: 50 } } },
        ],
        [
            "categories",
            "category-tags",
            { variant: "pills", alignment: "center", binding: { mode: "query", query: { limit: 50 } } },
        ],
        column(
            "columns",
            [
                [
                    "grid",
                    "recipe-grid",
                    {
                        styles: { root: { base: { perRow: 2 } } },
                        showCategory: true,
                        showExcerpt: true,
                        showMeta: false,
                        showByline: true,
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
                    { variant: "numbers", binding: { mode: "query", query: { target: "grid" } } },
                ],
            ],
            [popularItem(), aboutItem(siteTitle)]
        ),
        s.newsletter,
        s.footer,
    ]);

/** Categories row: every category of the entry, each linked. */
export const categoriesMetaProps = (): Record<string, unknown> => ({
    showAuthor: false,
    showDate: false,
    showCategory: true,
    binding: { mode: "field" },
});

/** "Written by <author> · <date>" line; the author comes from Settings. */
export const bylineMetaProps = (): Record<string, unknown> => ({
    authorPrefix: "",
    showAuthor: true,
    showDate: true,
    showCategory: false,
    binding: { mode: "field" },
});

export const shareProps = (): Record<string, unknown> => ({
    title: "",
    showX: true,
    showFacebook: true,
    showCopy: true,
    showNative: true,
});

export const likeProps = (): Record<string, unknown> => ({ label: "" });

/** Single recipe: cover photo, categories, title, byline, recipe, share, like, comments, sidebar. */
export const entryLayout = (siteTitle: string, styled?: StyledBlocks): BlogComponent[] =>
    assemble(siteTitle, styled, (s) => [
        s.header,
        column(
            "columns",
            [
                [
                    "image",
                    "image-block",
                    {
                        src: "",
                        alt: "",
                        styles: { root: { base: { itemWidth: 672 } } },
                        alignment: "center",
                        binding: { mode: "field", fields: { src: "image" } },
                    },
                ],
                ["meta-categories", "post-meta", categoriesMetaProps()],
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
                ["meta", "post-meta", bylineMetaProps()],
                ["recipe", "recipe-details", recipeDetailsProps()],
                ["share", "share-buttons", shareProps()],
                ["like", "like-button", likeProps()],
                ["comments", "comments-section", { title: "" }],
            ],
            [popularItem(), aboutItem(siteTitle)]
        ),
        s.newsletter,
        s.footer,
    ]);

/** Layout used when a collection has no template page of its own. */
export const defaultCollectionLayout = (
    kind: LayoutKind,
    siteTitle: string,
    styled?: StyledBlocks
): BlogComponent[] =>
    kind === "entry" ? entryLayout(siteTitle, styled) : archiveLayout(siteTitle, styled);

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
        ["cat-title", "page-header", { title: "Разгледай по категория", align: "center", styles: { title: { base: { fontSize: 24 }, wide: { fontSize: 30 } } } }],
        [
            "categories",
            "category-tags",
            {
                variant: "pills",
                alignment: "center",
                binding: { mode: "query", query: { collection: RECIPE_COLLECTION.slug, limit: 50 } },
            },
        ],
        ["latest-title", "page-header", { title: "Най-нови рецепти", align: "center", styles: { title: { base: { fontSize: 24 }, wide: { fontSize: 30 } } } }],
        [
            "grid",
            "recipe-grid",
            {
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
                variant: "numbers",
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

/** Wording of the contacts layout; the defaults are what a new blog stores. */
export interface ContactsLabels {
    heading: string;
    formTitle: string;
    formSubtitle: string;
    formButton: string;
}

const DEFAULT_CONTACTS_LABELS: ContactsLabels = {
    heading: "Контакти",
    // Empty: the form shows its wording in the site language.
    formTitle: "",
    formSubtitle: "",
    formButton: "",
};

export const contactsLayout = (
    siteTitle: string,
    labels: ContactsLabels = DEFAULT_CONTACTS_LABELS
): BlogComponent[] =>
    sequence([
        header(siteTitle),
        ["title", "page-header", { title: labels.heading, description: "", align: "center" }],
        [
            "form",
            "contact-form",
            {
                title: labels.formTitle,
                subtitle: labels.formSubtitle,
                buttonText: labels.formButton,
                showSubject: true,
            },
        ],
        footer(siteTitle),
    ]);
