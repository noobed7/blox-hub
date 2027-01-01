/**
 * Universal per-component Style layer. Every component inherits these options
 * so any block can be visually customized (background, spacing, typography,
 * borders, alignment, visibility) regardless of its type. Values live under
 * `props.style` and are applied by <StyledBlock>.
 */
import type { CSSProperties } from "react";
import type { FieldDef } from "./fields";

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

/** Inline CSS derived from a style object (only set properties are emitted). */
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

/** Universal style fields appended to every component in the Property Panel. */
export const STYLE_FIELDS: FieldDef[] = [
  { key: "style.backgroundColor", label: "Background", control: "color", group: "Style" },
  { key: "style.textColor", label: "Text color", control: "color", group: "Style" },
  {
    key: "style.fontFamily",
    label: "Font family",
    control: "select",
    group: "Style",
    options: [
      { label: "Inherit", value: "inherit" },
      { label: "Heading", value: "heading" },
      { label: "Body", value: "body" },
      { label: "Monospace", value: "mono" },
    ],
  },
  {
    key: "style.fontSize",
    label: "Font size",
    control: "select",
    group: "Style",
    options: [
      { label: "Inherit", value: "inherit" },
      { label: "XS", value: "xs" },
      { label: "Small", value: "sm" },
      { label: "Base", value: "base" },
      { label: "Large", value: "lg" },
      { label: "XL", value: "xl" },
      { label: "2XL", value: "2xl" },
    ],
  },
  {
    key: "style.textAlign",
    label: "Text align",
    control: "select",
    group: "Style",
    options: [
      { label: "Inherit", value: "inherit" },
      { label: "Left", value: "left" },
      { label: "Center", value: "center" },
      { label: "Right", value: "right" },
    ],
  },
  { key: "style.paddingX", label: "Padding X", control: "slider", group: "Style", min: 0, max: 96, step: 2, unit: "px" },
  { key: "style.paddingY", label: "Padding Y", control: "slider", group: "Style", min: 0, max: 96, step: 2, unit: "px" },
  { key: "style.marginY", label: "Margin Y", control: "slider", group: "Style", min: 0, max: 96, step: 2, unit: "px" },
  {
    key: "style.maxWidth",
    label: "Max width",
    control: "select",
    group: "Style",
    options: [
      { label: "None", value: "none" },
      { label: "Small", value: "sm" },
      { label: "Medium", value: "md" },
      { label: "Large", value: "lg" },
      { label: "XL", value: "xl" },
      { label: "2XL", value: "2xl" },
      { label: "Full", value: "full" },
    ],
  },
  {
    key: "style.align",
    label: "Block align",
    control: "select",
    group: "Style",
    options: [
      { label: "Left", value: "left" },
      { label: "Center", value: "center" },
      { label: "Right", value: "right" },
    ],
  },
  { key: "style.borderWidth", label: "Border width", control: "slider", group: "Style", min: 0, max: 8, step: 1, unit: "px" },
  { key: "style.borderColor", label: "Border color", control: "color", group: "Style" },
  { key: "style.borderRadius", label: "Border radius", control: "slider", group: "Style", min: 0, max: 40, step: 1, unit: "px" },
  {
    key: "style.boxShadow",
    label: "Shadow",
    control: "select",
    group: "Style",
    options: [
      { label: "None", value: "none" },
      { label: "Small", value: "sm" },
      { label: "Medium", value: "md" },
      { label: "Large", value: "lg" },
      { label: "XL", value: "xl" },
    ],
  },
  { key: "style.hidden", label: "Hidden", control: "switch", group: "Style", help: "Hide this block on the published page" },
  { key: "style.hideOnCategory", label: "Hidden on category pages", control: "switch", group: "Style", help: "Show this block on the full list, but not when one category is open" },
];
