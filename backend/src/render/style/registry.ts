/**
 * The named parts of every block and the style properties each part supports.
 * A property is only listed where it visibly does something.
 */

export const COLOR_TOKENS = [
    "foreground", "background", "primary", "primary-foreground", "secondary", "secondary-foreground",
    "accent", "muted", "muted-foreground", "card", "border", "transparent",
] as const;
export type ColorToken = (typeof COLOR_TOKENS)[number];
/** A theme colour name or "#rrggbb". */
export type ColorValue = string;

export const NUMBER_PROPS = {
    fontSize: { min: 8, max: 96, step: 1, unit: "px" },
    fontWeight: { min: 100, max: 900, step: 100, unit: "" },
    lineHeight: { min: 0.9, max: 2.5, step: 0.1, unit: "" },
    letterSpacing: { min: -0.05, max: 0.4, step: 0.01, unit: "em" },
    paddingX: { min: 0, max: 128, step: 4, unit: "px" },
    paddingY: { min: 0, max: 160, step: 4, unit: "px" },
    marginY: { min: 0, max: 160, step: 4, unit: "px" },
    borderWidth: { min: 0, max: 16, step: 1, unit: "px" },
    radius: { min: 0, max: 999, step: 2, unit: "px" },
    maxWidth: { min: 160, max: 1600, step: 10, unit: "px" },
    size: { min: 8, max: 96, step: 2, unit: "px" },
    // Sizes of blocks and pictures. "...Phone" applies below 768px only, its
    // pair above that only, so the two never change each other.
    blockWidth: { min: 20, max: 100, step: 5, unit: "%" },
    blockWidthPhone: { min: 20, max: 100, step: 5, unit: "%" },
    itemWidth: { min: 24, max: 1600, step: 4, unit: "px" },
    itemWidthPhone: { min: 24, max: 1600, step: 4, unit: "px" },
    imageWidth: { min: 10, max: 100, step: 5, unit: "%" },
    imageWidthPhone: { min: 10, max: 100, step: 5, unit: "%" },
    imageHeight: { min: 16, max: 1000, step: 4, unit: "px" },
    imageHeightPhone: { min: 16, max: 1000, step: 4, unit: "px" },
    gap: { min: 0, max: 96, step: 2, unit: "px" },
    gapPhone: { min: 0, max: 96, step: 2, unit: "px" },
    perRow: { min: 1, max: 6, step: 1, unit: "" },
    perRowPhone: { min: 1, max: 3, step: 1, unit: "" },
    /** Picture width divided by height. */
    ratio: { min: 0.4, max: 3, step: 0.05, unit: "" },
} as const;

export const ENUM_PROPS = {
    fontFamily: ["heading", "body", "ui", "mono"],
    textAlign: ["left", "center", "right"],
    textTransform: ["none", "uppercase"],
    fontStyle: ["normal", "italic"],
    textDecoration: ["none", "underline"],
    borderStyle: ["solid", "dashed", "dotted"],
    shadow: ["none", "sm", "md", "lg"],
    boxAlign: ["left", "center", "right"],
    /** Corners of small photos of people and recipes. */
    photoShape: ["circle", "rounded", "sharp"],
} as const;

export const COLOR_PROPS = ["color", "background", "borderColor"] as const;

export type NumberProp = keyof typeof NUMBER_PROPS;
export type EnumProp = keyof typeof ENUM_PROPS;
export type ColorProp = (typeof COLOR_PROPS)[number];
export type StyleProp = NumberProp | EnumProp | ColorProp;

export type StyleValues = Partial<Record<NumberProp, number>> &
    Partial<Record<ColorProp, ColorValue>> & { [K in EnumProp]?: (typeof ENUM_PROPS)[K][number] };

export interface PartStyle {
    base?: StyleValues;
    /** Applies on screens 768px and wider, on top of base. */
    wide?: StyleValues;
}
export type BlockStyle = Partial<Record<PartName, PartStyle>>;

const TYPE: StyleProp[] = ["fontSize", "fontFamily", "fontWeight", "lineHeight", "letterSpacing", "textTransform", "fontStyle", "textDecoration", "color"];
const BOX: StyleProp[] = ["background", "borderColor", "borderWidth", "borderStyle", "radius", "shadow", "paddingX", "paddingY"];

/** Every part name means the same kind of thing in every block. */
export const PART_PROPS = {
    root: [...BOX, "marginY", "maxWidth", "boxAlign", "blockWidth", "blockWidthPhone"],
    title: TYPE,
    text: TYPE,
    meta: TYPE,
    link: [...TYPE, "background", "borderColor", "borderWidth", "borderStyle", "radius", "paddingX", "paddingY"],
    button: [...TYPE, ...BOX],
    chip: [...TYPE, ...BOX],
    input: [...TYPE.filter((p) => p !== "textDecoration"), "background", "borderColor", "borderWidth", "borderStyle", "radius", "paddingX"],
    image: ["radius", "borderColor", "borderWidth", "borderStyle", "shadow"],
    card: ["background", "borderColor", "borderWidth", "borderStyle", "radius", "shadow"],
    icon: ["color", "size"],
    line: ["borderColor", "borderWidth", "marginY"],
    menu: ["background"],
} satisfies Record<string, StyleProp[]>;

export type PartName = keyof typeof PART_PROPS;
export const PART_NAMES = Object.keys(PART_PROPS) as PartName[];

export interface BlockPart {
    name: PartName;
    label: string;
    props: StyleProp[];
    /**
     * Selectors inside the block for markup that cannot carry data-bf-part
     * (headings and links typed into rich text).
     */
    within?: string[];
}

interface PartOptions {
    /** The element is a block of text, so alignment has an effect. */
    align?: boolean;
    within?: string[];
    omit?: StyleProp[];
    /** Settings only this block's part has, such as its size and cards per row. */
    add?: StyleProp[];
}
const part = (name: PartName, label: string, options: PartOptions = {}): BlockPart => ({
    name,
    label,
    within: options.within,
    props: [...PART_PROPS[name], ...(options.align ? (["textAlign"] as StyleProp[]) : []), ...(options.add ?? [])]
        .filter((p) => !options.omit?.includes(p)),
});

const block = part("root", "Whole block");
const aligned = { align: true };
/** A whole block that also has size settings; most have one per screen size. */
const sized = (...add: StyleProp[]) =>
    part("root", "Whole block", { add: add.flatMap((p) => (`${p}Phone` in NUMBER_PROPS ? [p, `${p}Phone` as StyleProp] : [p])) });
const CARD_GRID: StyleProp[] = ["itemWidth", "ratio", "imageHeight", "perRow", "gap"];

export const BLOCK_PARTS: Record<string, BlockPart[]> = {
    header: [sized("imageHeight"), part("title", "Blog name"), part("icon", "Menu and search icons"), part("menu", "Open menu background"), part("link", "Open menu links")],
    hero: [sized("imageHeight"), part("title", "Title", aligned), part("text", "Subtitle", aligned), part("input", "Search field"), part("button", "Search button")],
    navigation: [block, part("link", "Links")],
    "text-block": [
        sized("imageWidth"),
        part("text", "Text", aligned),
        part("title", "Headings", { align: true, within: ['[data-bf-part="text"] :is(h1,h2,h3,h4)'] }),
        part("link", "Links", { within: ['[data-bf-part="text"] a'] }),
    ],
    "image-block": [sized("imageWidth", "itemWidth", "imageHeight", "ratio"), part("image", "Photo"), part("meta", "Caption", aligned)],
    "image-gallery": [sized(...CARD_GRID), part("image", "Photos"), part("meta", "Labels on photos")],
    "category-cards": [sized(...CARD_GRID), part("card", "Tiles", { omit: ["background"] }), part("title", "Category name"), part("text", "Description")],
    "recipe-grid": [
        sized(...CARD_GRID), part("card", "Cards"), part("title", "Recipe title", aligned), part("text", "Excerpt", aligned),
        part("chip", "Category"), part("meta", "Date, author and times"),
    ],
    "popular-recipes": [sized("itemWidth", "gap", "photoShape"), part("title", "Heading", aligned), part("image", "Thumbnails"), part("link", "Recipe names")],
    sidebar: [sized("itemWidth", "photoShape"), part("title", "Headings", aligned), part("link", "Links"), part("text", "About text", aligned), part("image", "About photo")],
    newsletter: [
        sized("imageWidth", "itemWidth", "imageHeight", "ratio"), part("image", "Photo"), part("title", "Title", aligned), part("text", "Subtitle", aligned),
        part("input", "Email field"), part("button", "Button"), part("meta", "Privacy notice", aligned),
    ],
    "contact-form": [
        block, part("title", "Title", aligned), part("text", "Subtitle", aligned), part("meta", "Field names and notice"),
        part("input", "Fields"), part("button", "Send button"),
    ],
    footer: [block, part("link", "Menu links"), part("icon", "Social icons"), part("text", "Copyright", aligned)],
    "author-bio": [sized("itemWidth", "photoShape"), part("image", "Photo"), part("title", "Name"), part("text", "Bio"), part("icon", "Social icons")],
    "search-bar": [block, part("input", "Search field")],
    "social-links": [block, part("icon", "Icons")],
    "comments-section": [
        block, part("title", "Heading", aligned), part("card", "Comment boxes"), part("text", "Comment text"),
        part("meta", "Names and dates"), part("input", "Form fields"), part("button", "Post button"),
    ],
    divider: [block, part("line", "Line")],
    spacer: [part("root", "Space", { omit: ["paddingX", "paddingY", "boxAlign", "maxWidth", "shadow", "blockWidth", "blockWidthPhone"] })],
    "announcement-bar": [block, part("text", "Text"), part("link", "Link")],
    "category-tags": [block, part("chip", "Tags")],
    "recipe-list": [
        sized("itemWidth", "ratio", "imageHeight", "gap"), part("image", "Photos"), part("chip", "Category"), part("title", "Recipe title", aligned),
        part("text", "Excerpt", aligned), part("meta", "Date, author and times"), part("link", "View recipe link"),
    ],
    pagination: [block, part("link", "Page buttons")],
    "two-column-layout": [block],
    "post-meta": [block, part("chip", "Category"), part("meta", "Author and date")],
    "page-header": [block, part("title", "Title", aligned), part("text", "Description", aligned)],
    "ingredients-list": [block, part("title", "Heading", aligned), part("text", "Items"), part("icon", "Bullets")],
    "recipe-details": [
        sized("imageWidth", ...CARD_GRID), part("title", "Headings", aligned), part("text", "Text"), part("card", "Times box"),
        part("meta", "Times and servings"), part("chip", "Tags"), part("link", "Links in the text"), part("image", "Photos"),
    ],
    "share-buttons": [block, part("title", "Heading", aligned), part("button", "Buttons")],
    "like-button": [block, part("button", "Button")],
};

export const blockParts = (type: string): BlockPart[] =>
    (Object.prototype.hasOwnProperty.call(BLOCK_PARTS, type) ? BLOCK_PARTS[type] : []);

/** Parts offered when styling every block at once, in the order shown. */
export const BLOG_PARTS: BlockPart[] = [
    part("title", "Titles and headings"), part("text", "Body text"), part("meta", "Small details"), part("link", "Links"),
    part("button", "Buttons"), part("chip", "Tags and categories"), part("input", "Form fields"), part("card", "Cards"),
    part("image", "Photos"), part("icon", "Icons"), part("root", "Every block", { add: ["ratio"] }),
];
