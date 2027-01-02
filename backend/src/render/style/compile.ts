/**
 * Turns stored styles into CSS. Precedence, lowest first: whole blog, block
 * type, single block. Specificity grows with each level and starts above the
 * renderer's utility classes, so no !important and no order dependence.
 * Every value is checked here again; anything unexpected is left out.
 */
import {
    BLOCK_PARTS, BLOG_PARTS, COLOR_TOKENS, ENUM_PROPS, NUMBER_PROPS,
    blockParts, type BlockPart, type BlockStyle, type PartName, type StyleProp, type StyleValues,
} from "./registry";
import type { DesignTheme } from "./theme";

/** Everything that defines the blog's look. */
export interface Design extends DesignTheme {
    parts?: BlockStyle;
    types?: Record<string, BlockStyle>;
}

export interface StyledBlockRef {
    id: string;
    type: string;
    styles?: unknown;
}

/** "public" uses a media query; "phone" and "wide" are for the builder canvas. */
export type CompileMode = "public" | "phone" | "wide";

export const WIDE_MIN_PX = 768;
export const SAFE_ID = /^[A-Za-z0-9_-]{1,128}$/;
const HEX = /^#[0-9a-fA-F]{6}$/;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export const isValidValue = (prop: string, value: unknown): boolean => {
    if (Object.prototype.hasOwnProperty.call(NUMBER_PROPS, prop)) {
        const range = NUMBER_PROPS[prop as keyof typeof NUMBER_PROPS];
        return typeof value === "number" && Number.isFinite(value) && value >= range.min && value <= range.max;
    }
    if (Object.prototype.hasOwnProperty.call(ENUM_PROPS, prop)) {
        return (ENUM_PROPS[prop as keyof typeof ENUM_PROPS] as readonly unknown[]).includes(value);
    }
    if (prop === "color" || prop === "background" || prop === "borderColor") {
        return typeof value === "string" && (HEX.test(value) || (COLOR_TOKENS as readonly string[]).includes(value));
    }
    return false;
};

const color = (v: string) => (v.startsWith("#") || v === "transparent" ? v : `hsl(var(--${v}))`);

const SHADOWS: Record<string, string> = {
    none: "none",
    sm: "0 1px 2px rgb(0 0 0 / 0.1)",
    md: "0 4px 10px rgb(0 0 0 / 0.14)",
    lg: "0 12px 28px rgb(0 0 0 / 0.2)",
};

/** CSS for every screen, and for phones or computers only. */
interface Declarations {
    all: string;
    phone: string;
    computer: string;
}

const ROUNDS: Record<string, string> = { circle: "9999px", rounded: "0.5rem", sharp: "0px" };

/**
 * Sizes of blocks and pictures for one screen size. Most become --bf-*
 * variables that the renderers' classes read (see layout.ts).
 */
const sizeDeclarations = (v: StyleValues, screen: "" | "Phone"): string => {
    const out: string[] = [];
    const add = (property: string, value: string | number) => out.push(`${property}:${value}`);
    const imageWidth = v[`imageWidth${screen}`];
    const itemWidth = v[`itemWidth${screen}`];
    const imageHeight = v[`imageHeight${screen}`];
    const gap = v[`gap${screen}`];
    const perRow = v[`perRow${screen}`];
    const blockWidth = v[`blockWidth${screen}`];
    if (imageWidth !== undefined) {
        add("--bf-img-w", `${imageWidth}%`);
        // A share of the block must not be cut short by the default size limit.
        add("--bf-item", "4000px");
    }
    if (itemWidth !== undefined) add("--bf-item", `${itemWidth}px`);
    if (imageHeight !== undefined) {
        add("--bf-h", `${imageHeight}px`);
        add("--bf-ratio", "auto");
    }
    if (gap !== undefined) add("--bf-gap", `${gap}px`);
    if (perRow !== undefined) add("--bf-row", perRow);
    if (blockWidth !== undefined) {
        add("width", `${blockWidth}%`);
        if (!v.boxAlign) {
            add("margin-left", "auto");
            add("margin-right", "auto");
        }
    }
    return out.join(";");
};

const declarations = (name: PartName, allowed: StyleProp[], raw: unknown): Declarations => {
    if (!isRecord(raw)) return { all: "", phone: "", computer: "" };
    const values = Object.fromEntries(
        Object.entries(raw).filter(([k, v]) => (allowed as string[]).includes(k) && isValidValue(k, v))
    ) as StyleValues;
    const out: string[] = [];
    const add = (property: string, value: string | number) => out.push(`${property}:${value}`);
    const v = values;
    if (v.fontSize !== undefined) add("font-size", `${v.fontSize}px`);
    if (v.fontFamily) add("font-family", `var(--font-${v.fontFamily})`);
    if (v.fontWeight !== undefined) add("font-weight", v.fontWeight);
    if (v.lineHeight !== undefined) add("line-height", v.lineHeight);
    if (v.letterSpacing !== undefined) add("letter-spacing", `${v.letterSpacing}em`);
    if (v.textAlign) add("text-align", v.textAlign);
    if (v.textTransform) add("text-transform", v.textTransform);
    if (v.fontStyle) add("font-style", v.fontStyle);
    if (v.textDecoration) add("text-decoration-line", v.textDecoration);
    if (v.color) add("color", color(v.color));
    if (v.background) {
        add("background-color", color(v.background));
        add("background-image", "none");
    }
    if (v.borderColor) add("border-color", color(v.borderColor));
    if (v.borderWidth !== undefined) add("border-width", name === "line" ? `${v.borderWidth}px 0 0` : `${v.borderWidth}px`);
    if (v.borderStyle) add("border-style", v.borderStyle);
    else if (v.borderWidth && name !== "line") add("border-style", "solid");
    if (v.radius !== undefined) {
        add("border-radius", `${v.radius}px`);
        if (name === "card" || name === "root") add("overflow", "hidden");
    }
    if (v.shadow) add("box-shadow", SHADOWS[v.shadow]);
    if (v.paddingX !== undefined) {
        add("padding-left", `${v.paddingX}px`);
        add("padding-right", `${v.paddingX}px`);
    }
    if (v.paddingY !== undefined) {
        add("padding-top", `${v.paddingY}px`);
        add("padding-bottom", `${v.paddingY}px`);
    }
    if (v.marginY !== undefined) {
        add("margin-top", `${v.marginY}px`);
        add("margin-bottom", `${v.marginY}px`);
    }
    if (v.maxWidth !== undefined) {
        add("max-width", `${v.maxWidth}px`);
        add("width", "100%");
    }
    const place = v.boxAlign ?? (v.maxWidth !== undefined ? "center" : undefined);
    if (place) {
        add("margin-left", place === "left" ? "0" : "auto");
        add("margin-right", place === "right" ? "0" : "auto");
    }
    if (v.size !== undefined) {
        add("width", `${v.size}px`);
        add("height", `${v.size}px`);
        add("flex-shrink", 0);
    }
    if (v.ratio !== undefined) add("--bf-ratio", v.ratio);
    if (v.photoShape) add("--bf-round", ROUNDS[v.photoShape]);
    return { all: out.join(";"), phone: sizeDeclarations(v, "Phone"), computer: sizeDeclarations(v, "") };
};

type Level = "blog" | "type" | "block";

/** Parts with nested links or spans, which would not follow weight and underline on their own. */
const NESTING_PARTS: PartName[] = ["chip", "meta", "button"];
const nestedDeclarations = (css: string) =>
    css.split(";")
        .map((d) => d.split(":")[0])
        .filter((property) => property === "font-weight" || property === "text-decoration-line")
        .map((property) => `${property}:inherit`)
        .join(";");

/** Attribute selectors repeated to set the level's specificity: 4, 5, 6. */
const selectorsFor = (level: Level, key: string, part: BlockPart): string[] => {
    const own = `[data-bf-part="${part.name}"][data-bf-part][data-bf-part][data-bf-part]`;
    const scope = level === "type" ? `[data-bf-type="${key}"]` : level === "block" ? `[data-bf-id="${key}"][data-bf-id]` : "";
    if (part.within) {
        // Rich text elements have no attribute of their own, so the level is padded on the block.
        const boost = "[data-bf-type]".repeat(level === "blog" ? 2 : level === "type" ? 3 : 4);
        const prefix = level === "blog" ? `[data-bf-type="text-block"]${boost}` : `${scope.replace("[data-bf-id]", "")}${boost}`;
        return part.within.map((w) => `${prefix} ${w}`);
    }
    if (part.name === "root") return [`${scope}${own}`];
    return [scope ? `${scope} ${own}` : own];
};

export const compileStyles = (
    design: Design | null | undefined,
    blocks: StyledBlockRef[],
    mode: CompileMode = "public"
): string => {
    const base: string[] = [];
    const wide: string[] = [];
    const phone: string[] = [];
    const emit = (level: Level, key: string, parts: BlockPart[], styles: unknown) => {
        if (!isRecord(styles)) return;
        for (const part of parts) {
            const style = styles[part.name];
            if (!isRecord(style)) continue;
            const selector = selectorsFor(level, key, part).join(",");
            const b = declarations(part.name, part.props, style.base);
            const w = declarations(part.name, part.props, style.wide);
            const nested = NESTING_PARTS.includes(part.name)
                ? selectorsFor(level, key, part).map((sel) => `${sel} *:not([data-bf-part])`).join(",")
                : "";
            const both = [w.all, w.computer].filter(Boolean).join(";");
            for (const [css, out] of [[b.all, base], [b.phone, phone], [b.computer, wide], [both, wide]] as const) {
                if (!css) continue;
                out.push(`${selector}{${css}}`);
                const inherited = nested && nestedDeclarations(css);
                if (inherited) out.push(`${nested}{${inherited}}`);
            }
        }
    };

    emit("blog", "", BLOG_PARTS, design?.parts);
    // Headings and links typed into rich text follow the blog-wide choice too.
    emit("blog", "", BLOCK_PARTS["text-block"].filter((p) => p.within), design?.parts);
    for (const [type, styles] of Object.entries(design?.types ?? {})) {
        if (Object.prototype.hasOwnProperty.call(BLOCK_PARTS, type)) emit("type", type, blockParts(type), styles);
    }
    for (const b of blocks) {
        if (SAFE_ID.test(b.id)) emit("block", b.id, blockParts(b.type), b.styles);
    }

    // Screen rules follow all base rules; a higher level still wins through specificity.
    if (mode === "phone") return [...base, ...phone].join("\n");
    if (mode === "wide") return [...base, ...wide].join("\n");
    const media = (query: string, css: string[]) => (css.length ? [`@media (${query}){${css.join("\n")}}`] : []);
    return [...base, ...media(`max-width:${WIDE_MIN_PX - 0.02}px`, phone), ...media(`min-width:${WIDE_MIN_PX}px`, wide)].join("\n");
};

/** Every block of a page with its own styles, including those in columns. */
export const collectStyledBlocks = (components: unknown, out: StyledBlockRef[] = []): StyledBlockRef[] => {
    if (!Array.isArray(components)) return out;
    for (const c of components) {
        if (!isRecord(c) || typeof c.id !== "string" || typeof c.type !== "string") continue;
        const props = isRecord(c.props) ? c.props : {};
        if (props.styles) out.push({ id: c.id, type: c.type, styles: props.styles });
        collectStyledBlocks(props.leftContent, out);
        collectStyledBlocks(props.rightContent, out);
    }
    return out;
};

/** Attributes the renderers put on a block's outermost element. */
export const blockAttrs = (type: string, id: string) => ({
    "data-bf-type": type,
    "data-bf-id": id,
    "data-bf-part": "root",
});

/** First problem with a styles object for these parts, or null. Used to reject writes. */
export const stylesError = (parts: BlockPart[], styles: unknown): string | null => {
    if (styles === undefined || styles === null) return null;
    if (!isRecord(styles)) return "styles must be an object";
    for (const [name, style] of Object.entries(styles)) {
        const part = parts.find((p) => p.name === name);
        if (!part) return `unknown part "${name}"`;
        if (!isRecord(style)) return `${name} must be an object`;
        for (const [screen, values] of Object.entries(style)) {
            if (screen !== "base" && screen !== "wide") return `${name}: unknown key "${screen}"`;
            if (!isRecord(values)) return `${name}.${screen} must be an object`;
            for (const [prop, value] of Object.entries(values)) {
                if (!(part.props as string[]).includes(prop)) return `${name}: "${prop}" is not a setting of this part`;
                if (!isValidValue(prop, value)) return `${name}.${screen}.${prop} has an invalid value`;
            }
        }
    }
    return null;
};
