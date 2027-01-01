/**
 * Universal per-component Style layer, kept in sync with the admin builder so a
 * published block renders with the same background/spacing/typography/border/
 * visibility rules as its preview. Values live under `props.style` and are
 * applied by <StyledBlock>.
 */
import type { CSSProperties } from "react";

export interface StyleProps {
    backgroundColor?: string;
    textColor?: string;
    fontFamily?: "inherit" | "heading" | "body" | "mono";
    fontSize?: "inherit" | "xs" | "sm" | "base" | "lg" | "xl" | "2xl";
    textAlign?: "inherit" | "left" | "center" | "right";
    paddingX?: number;
    paddingY?: number;
    marginY?: number;
    maxWidth?: "none" | "sm" | "md" | "lg" | "xl" | "2xl" | "full";
    align?: "left" | "center" | "right";
    borderWidth?: number;
    borderColor?: string;
    borderRadius?: number;
    boxShadow?: "none" | "sm" | "md" | "lg" | "xl";
    hidden?: boolean;
    /** Left out when a list template is showing one category. */
    hideOnCategory?: boolean;
}

export const MAX_WIDTH_CLASS: Record<string, string> = {
    none: "",
    sm: "max-w-sm",
    md: "max-w-md",
    lg: "max-w-lg",
    xl: "max-w-xl",
    "2xl": "max-w-2xl",
    full: "max-w-full",
};

export const SHADOW_CLASS: Record<string, string> = {
    none: "",
    sm: "shadow-sm",
    md: "shadow-md",
    lg: "shadow-lg",
    xl: "shadow-xl",
};

export const FONT_SIZE_CLASS: Record<string, string> = {
    inherit: "",
    xs: "text-xs",
    sm: "text-sm",
    base: "text-base",
    lg: "text-lg",
    xl: "text-xl",
    "2xl": "text-2xl",
};

export const TEXT_ALIGN_CLASS: Record<string, string> = {
    inherit: "",
    left: "text-left",
    center: "text-center",
    right: "text-right",
};

export const BLOCK_ALIGN_CLASS: Record<string, string> = {
    left: "mr-auto",
    center: "mx-auto",
    right: "ml-auto",
};

export function styleToCss(style?: StyleProps): CSSProperties {
    const css: CSSProperties = {};
    if (!style) return css;
    if (style.backgroundColor) css.backgroundColor = style.backgroundColor;
    if (style.textColor) css.color = style.textColor;
    if (style.paddingX != null) {
        css.paddingLeft = style.paddingX;
        css.paddingRight = style.paddingX;
    }
    if (style.paddingY != null) {
        css.paddingTop = style.paddingY;
        css.paddingBottom = style.paddingY;
    }
    if (style.marginY != null) {
        css.marginTop = style.marginY;
        css.marginBottom = style.marginY;
    }
    if (style.borderWidth) {
        css.borderWidth = style.borderWidth;
        css.borderStyle = "solid";
        css.borderColor = style.borderColor || "hsl(var(--border))";
    }
    if (style.borderRadius != null) css.borderRadius = style.borderRadius;
    if (style.fontFamily && style.fontFamily !== "inherit") {
        css.fontFamily = `var(--font-${style.fontFamily})`;
    }
    return css;
}

export function styleClassName(style?: StyleProps): string {
    if (!style) return "";
    const classes: string[] = [];
    if (style.fontSize) classes.push(FONT_SIZE_CLASS[style.fontSize] ?? "");
    if (style.textAlign) classes.push(TEXT_ALIGN_CLASS[style.textAlign] ?? "");
    if (style.boxShadow) classes.push(SHADOW_CLASS[style.boxShadow] ?? "");
    if (style.maxWidth && style.maxWidth !== "none") {
        classes.push(MAX_WIDTH_CLASS[style.maxWidth] ?? "");
        classes.push(BLOCK_ALIGN_CLASS[style.align ?? "center"] ?? "mx-auto");
    }
    return classes.filter(Boolean).join(" ");
}
