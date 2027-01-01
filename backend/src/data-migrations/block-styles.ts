import { and, eq, isNotNull } from "drizzle-orm";
import { pagesTable, settingsTable } from "@/db/index";
import type { DbOrTx } from "@/db";
import {
    blockParts, isValidValue, NUMBER_PROPS, themes,
    type BlockStyle, type Design, type PartName, type StyleProp,
} from "@/render/style";
import type { BlockTransform } from "./stored-blocks";

/**
 * Moves the old look settings (the universal `style` object and per-block size
 * and colour props) to styles per named part. Values equal to the old defaults
 * are dropped so that they do not override the blog's design.
 */

type Props = Record<string, unknown>;
type Screen = "base" | "wide";

const isRecord = (v: unknown): v is Props => typeof v === "object" && v !== null && !Array.isArray(v);

/** "#rrggbb" in lower case, or undefined for anything else. */
const hex = (v: unknown): string | undefined => {
    if (typeof v !== "string") return undefined;
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v.trim());
    if (!m) return undefined;
    const h = m[1].length === 3 ? m[1].replace(/./g, "$&$&") : m[1];
    return `#${h.toLowerCase()}`;
};
/** A stored colour that differs from the old default. */
const custom = (v: unknown, oldDefault?: string) => {
    const color = hex(v);
    return color && color !== oldDefault ? color : undefined;
};
const readableOn = (bg: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(bg.slice(i, i + 2), 16));
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.6 ? "#ffffff" : "#111111";
};
const clamp = (prop: keyof typeof NUMBER_PROPS, v: unknown) =>
    typeof v === "number" && Number.isFinite(v)
        ? Math.min(NUMBER_PROPS[prop].max, Math.max(NUMBER_PROPS[prop].min, v))
        : undefined;

const TEXT_SIZES: Record<string, number> = { xs: 12, sm: 14, base: 16, lg: 18, xl: 20, "2xl": 24, "3xl": 30 };
const SHADOWS = ["sm", "md", "lg"];
const BOX_WIDTHS: Record<string, number> = { sm: 384, md: 448, lg: 512, xl: 576, "2xl": 672 };
const CARD_TITLES: Record<string, [number, number]> = { lg: [24, 30], xl: [30, 36] };
const PAGE_TITLES: Record<string, [number, number]> = { lg: [24, 24], xl: [24, 30], "3xl": [36, 48] };

const LEGACY: Record<string, string[]> = {
    header: ["titleSize", "titleFont", "titleColor", "titleStyle", "titleWeight", "backgroundColor"],
    hero: ["backgroundColor", "searchButtonColor", "searchButtonTextColor"],
    "text-block": ["fontSize", "maxWidth"],
    "image-block": ["rounded"],
    "recipe-grid": ["titleSize"],
    "recipe-list": ["titleSize"],
    newsletter: ["backgroundColor"],
    "contact-form": ["backgroundColor"],
    footer: ["backgroundColor"],
    "author-bio": ["backgroundColor", "nameSize", "nameColor", "bioSize", "bioColor", "padding", "showBorder", "borderColor"],
    "search-bar": ["variant"],
    "social-links": ["size"],
    divider: ["color"],
    "announcement-bar": ["backgroundColor", "textColor"],
    "category-tags": ["font", "textSize", "underlined", "color"],
    "page-header": ["size"],
};

export const blockStyles: BlockTransform = ({ type, props }) => {
    const legacy = (LEGACY[type] ?? []).filter((key) => key in props);
    if (!("style" in props) && legacy.length === 0) return null;

    const parts = blockParts(type);
    const styles: Record<string, Partial<Record<Screen, Record<string, unknown>>>> = {};
    /** Sets a value on a part, unless the part has no such setting. Later calls win. */
    const set = (part: PartName, prop: StyleProp, value: unknown, screen: Screen = "base") => {
        if (value === undefined || !parts.find((p) => p.name === part)?.props.includes(prop)) return;
        if (!isValidValue(prop, value)) return;
        ((styles[part] ??= {})[screen] ??= {})[prop] = value;
    };
    const next: Props = { ...props };
    delete next.style;
    for (const key of legacy) delete next[key];

    // The universal style object sat outside the block, so block-specific values below override it.
    const universal = isRecord(props.style) ? props.style : {};
    if (universal.hidden === true) next.hidden = true;
    if (universal.hideOnCategory === true) next.hideOnCategory = true;
    const textParts = parts.filter((p) => p.name !== "root" && p.props.includes("color"));
    for (const p of textParts) {
        set(p.name, "color", hex(universal.textColor));
        if (universal.fontFamily !== "inherit") set(p.name, "fontFamily", universal.fontFamily);
    }
    const mainText = (["text", "chip", "link", "title"] as PartName[]).find((name) => parts.some((p) => p.name === name));
    if (mainText) set(mainText, "fontSize", TEXT_SIZES[universal.fontSize as string]);
    if (universal.textAlign && universal.textAlign !== "inherit") {
        const alignable = parts.filter((p) => p.props.includes("textAlign"));
        for (const p of alignable) set(p.name, "textAlign", universal.textAlign);
        if (!alignable.length && "alignment" in props) next.alignment = universal.textAlign;
    }
    set("root", "background", hex(universal.backgroundColor));
    set("root", "paddingX", clamp("paddingX", universal.paddingX));
    set("root", "paddingY", clamp("paddingY", universal.paddingY));
    set("root", "marginY", clamp("marginY", universal.marginY));
    if (typeof universal.borderWidth === "number" && universal.borderWidth > 0) {
        set("root", "borderWidth", clamp("borderWidth", universal.borderWidth));
        set("root", "borderColor", hex(universal.borderColor) ?? "border");
    }
    set("root", "radius", clamp("radius", universal.borderRadius));
    if (SHADOWS.concat("xl").includes(universal.boxShadow as string)) {
        set("root", "shadow", universal.boxShadow === "xl" ? "lg" : universal.boxShadow);
    }
    const width = BOX_WIDTHS[universal.maxWidth as string];
    if (width) {
        set("root", "maxWidth", width);
        set("root", "boxAlign", universal.align ?? "center");
    }

    const cardTitle = (sizes: [number, number] | undefined) => {
        if (!sizes) return;
        set("title", "fontSize", sizes[0]);
        set("title", "fontSize", sizes[1], "wide");
    };
    switch (type) {
        case "header":
            if (props.titleSize !== "xl") set("title", "fontSize", TEXT_SIZES[props.titleSize as string]);
            if (props.titleFont !== "heading") set("title", "fontFamily", props.titleFont);
            set("title", "color", custom(props.titleColor, "#111111"));
            if (props.titleStyle === "italic") set("title", "fontStyle", "italic");
            if (props.titleWeight === "light") set("title", "fontWeight", 300);
            if (props.titleWeight === "normal") set("title", "fontWeight", 400);
            set("root", "background", custom(props.backgroundColor, "#ffffff"));
            break;
        case "hero":
            // The plain colour was only used when there was no photo.
            if (!props.backgroundImage) set("root", "background", hex(props.backgroundColor));
            set("button", "background", hex(props.searchButtonColor));
            set("button", "color", hex(props.searchButtonTextColor));
            break;
        case "text-block":
            if (props.fontSize === "small") set("text", "fontSize", 14);
            if (props.fontSize === "large") set("text", "fontSize", 18);
            if (props.maxWidth === "narrow") set("root", "maxWidth", 680);
            if (props.maxWidth === "medium") set("root", "maxWidth", 880);
            break;
        case "image-block":
            if (props.rounded === false) set("image", "radius", 0);
            break;
        case "recipe-grid":
        case "recipe-list":
            cardTitle(CARD_TITLES[props.titleSize as string]);
            break;
        case "page-header":
            cardTitle(PAGE_TITLES[props.size as string]);
            break;
        case "newsletter": {
            const bg = hex(props.backgroundColor);
            set("root", "background", bg);
            // Text colour used to follow the background automatically.
            if (bg) for (const part of ["title", "text", "meta"] as const) set(part, "color", readableOn(bg));
            break;
        }
        case "contact-form":
        case "footer":
            set("root", "background", hex(props.backgroundColor));
            break;
        case "author-bio": {
            const bg = custom(props.backgroundColor, "#f5f5f5");
            set("root", "background", bg);
            // With an own background the old text colours belong to it, defaults included.
            const nameColor = bg ? hex(props.nameColor) ?? "#000000" : custom(props.nameColor, "#000000");
            set("title", "color", nameColor);
            set("icon", "color", nameColor);
            set("text", "color", bg ? hex(props.bioColor) ?? "#666666" : custom(props.bioColor, "#666666"));
            if (props.nameSize !== "lg") set("title", "fontSize", TEXT_SIZES[props.nameSize as string]);
            if (props.bioSize !== "sm") set("text", "fontSize", TEXT_SIZES[props.bioSize as string]);
            const padding = ({ none: 0, sm: 12, lg: 32, xl: 48 } as Record<string, number>)[props.padding as string];
            set("root", "paddingX", padding);
            set("root", "paddingY", padding);
            if (props.showBorder === true) {
                set("root", "borderWidth", 2);
                set("root", "borderColor", hex(props.borderColor) ?? "#e5e5e5");
            }
            break;
        }
        case "search-bar":
            if (props.variant === "rounded") set("input", "radius", 999);
            if (props.variant === "boxed") set("input", "radius", 0);
            break;
        case "social-links":
            if (props.size === "small") set("icon", "size", 16);
            if (props.size === "large") set("icon", "size", 24);
            break;
        case "divider":
            set("line", "borderColor", hex(props.color));
            break;
        case "announcement-bar": {
            const bg = custom(props.backgroundColor, "#111111");
            const text = custom(props.textColor, "#ffffff");
            // Background and text were chosen as a pair, so a change to one keeps both.
            if (bg || text) {
                set("root", "background", hex(props.backgroundColor));
                set("text", "color", hex(props.textColor));
                set("link", "color", hex(props.textColor));
            }
            break;
        }
        case "category-tags":
            if (props.font === "body" || props.font === "ui") set("chip", "fontFamily", props.font);
            if (props.textSize !== "base") set("chip", "fontSize", TEXT_SIZES[props.textSize as string]);
            if (props.underlined === true) set("chip", "textDecoration", "underline");
            if (props.color === "primary" || props.color === "accent") set("chip", "color", props.color);
            break;
    }

    const existing = isRecord(props.styles) ? (props.styles as BlockStyle) : {};
    const merged = { ...styles, ...existing };
    if (Object.keys(merged).length) next.styles = merged;
    return { type, props: next };
};

/**
 * Pages used to pick their own theme. The home page's theme becomes the preset
 * of the blog-wide design (the stored colour and font overrides stay on top).
 */
export const migrateBlogDesign = async (tx: DbOrTx): Promise<number> => {
    const themed = await tx.select().from(pagesTable).where(isNotNull(pagesTable.theme));
    const tenants = new Set(themed.map((p) => p.clientGuid));
    for (const clientGuid of tenants) {
        const [settings] = await tx.select().from(settingsTable).where(eq(settingsTable.clientGuid, clientGuid));
        const pages = await tx.select().from(pagesTable).where(eq(pagesTable.clientGuid, clientGuid));
        const homeSlug = settings?.homeSlug?.trim() || "home";
        const home =
            pages.find((p) => p.slug === homeSlug && p.status === "published") ?? pages.find((p) => p.slug === homeSlug);
        const counts = new Map<string, number>();
        for (const p of pages) if (p.theme) counts.set(p.theme, (counts.get(p.theme) ?? 0) + 1);
        const chosen = home ? home.theme : [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];

        const design: Design = settings?.design ?? {};
        if (chosen && !design.preset && themes.some((t) => t.id === chosen)) {
            const next = { ...design, preset: chosen };
            if (settings) await tx.update(settingsTable).set({ design: next }).where(eq(settingsTable.id, settings.id));
            else await tx.insert(settingsTable).values({ clientGuid, design: next });
        }
        await tx.update(pagesTable).set({ theme: null }).where(and(eq(pagesTable.clientGuid, clientGuid), isNotNull(pagesTable.theme)));
    }
    return tenants.size;
};
