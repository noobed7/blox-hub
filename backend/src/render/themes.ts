import type { CSSProperties } from "react";
import type { Theme } from "./types";

/** Theme presets, mirrored from the admin builder's ThemeSelector. */
export const themes: Theme[] = [
    {
        id: "default",
        name: "Default",
        colors: { primary: "222.2 47.4% 11.2%", secondary: "210 40% 96.1%", background: "0 0% 100%", text: "222.2 47.4% 11.2%", accent: "210 40% 96.1%" },
        fonts: { heading: "serif", body: "sans-serif" },
    },
    {
        id: "forest",
        name: "Forest",
        colors: { primary: "142 70% 30%", secondary: "142 30% 90%", background: "60 20% 98%", text: "142 70% 15%", accent: "142 50% 40%" },
        fonts: { heading: "serif", body: "sans-serif" },
    },
    {
        id: "ocean",
        name: "Ocean",
        colors: { primary: "200 80% 40%", secondary: "200 30% 90%", background: "200 20% 98%", text: "200 80% 15%", accent: "180 60% 45%" },
        fonts: { heading: "sans-serif", body: "sans-serif" },
    },
    {
        id: "sunset",
        name: "Sunset",
        colors: { primary: "25 95% 53%", secondary: "25 30% 90%", background: "30 20% 98%", text: "25 80% 15%", accent: "350 80% 55%" },
        fonts: { heading: "serif", body: "sans-serif" },
    },
    {
        id: "lavender",
        name: "Lavender",
        colors: { primary: "270 60% 50%", secondary: "270 30% 92%", background: "270 20% 98%", text: "270 60% 15%", accent: "300 50% 55%" },
        fonts: { heading: "serif", body: "sans-serif" },
    },
    {
        // Dark-green heritage look: Literata body and headings, Jost for small caps labels.
        id: "heritage",
        name: "Heritage",
        colors: { primary: "167 68% 16%", secondary: "0 0% 96%", background: "0 0% 96.5%", text: "0 0% 0%", accent: "172 49% 72%" },
        fonts: { heading: "literata", body: "literata", ui: "jost" },
    },
    {
        // Display serif headings over a light-weight reading font, Jost for small labels.
        id: "editorial",
        name: "Editorial",
        colors: { primary: "0 0% 10%", secondary: "0 0% 95%", background: "0 0% 100%", text: "0 0% 10%", accent: "12 55% 45%" },
        fonts: { heading: "playfair", body: "literata", ui: "jost", bodyWeight: 300 },
    },
    {
        id: "midnight",
        name: "Midnight",
        colors: { primary: "220 80% 60%", secondary: "220 30% 20%", background: "220 30% 10%", text: "220 20% 95%", accent: "260 70% 60%" },
        fonts: { heading: "sans-serif", body: "sans-serif" },
    },
];

/** Font keys a theme (or a per-blog override) may use. Loaded in globals.css. */
export const FONT_KEYS = ["serif", "sans-serif", "literata", "jost", "playfair"] as const;
export type FontKey = (typeof FONT_KEYS)[number];

/** Body weights a theme (or a per-blog override) may use. */
export const BODY_WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900] as const;

/** CSS font stack for a theme font key. Keys are loaded in globals.css. */
export const FONT_STACKS: Record<FontKey, string> = {
    serif: "Lora, serif",
    "sans-serif": "Inter, sans-serif",
    literata: "Literata, serif",
    jost: "Jost, sans-serif",
    playfair: '"Playfair Display", serif',
};

export const fontStack = (key: string | undefined): string =>
    (FONT_STACKS as Record<string, string>)[key ?? ""] ?? FONT_STACKS["sans-serif"];

/** Per-blog values applied on top of whichever preset a page uses. Validated in types/settings. */
export interface ThemeOverrides {
    colors?: Partial<Theme["colors"]>;
    fonts?: Partial<Theme["fonts"]>;
}

/** A preset with a blog's overrides on top; unset override values keep the preset's. */
export function applyThemeOverrides(theme: Theme, overrides?: ThemeOverrides | null): Theme {
    if (!overrides) return theme;
    const defined = <T extends object>(o?: T): Partial<T> =>
        Object.fromEntries(Object.entries(o ?? {}).filter(([, v]) => v !== undefined && v !== null)) as Partial<T>;
    return {
        ...theme,
        colors: { ...theme.colors, ...defined(overrides.colors) },
        fonts: { ...theme.fonts, ...defined(overrides.fonts) },
    };
}

/**
 * Produces the CSS-variable overrides for a theme id, matching how the builder
 * applies a theme to its canvas (applyThemeToElement). The blog's own overrides
 * are layered on top of the preset.
 */
export function themeToCssVars(
    themeId: string | null | undefined,
    overrides?: ThemeOverrides | null
): CSSProperties {
    const preset = themes.find((t) => t.id === (themeId || "default")) ?? themes[0];
    const theme = applyThemeOverrides(preset, overrides);
    return {
        ...(theme.fonts.bodyWeight ? { fontWeight: theme.fonts.bodyWeight } : {}),
        "--primary": theme.colors.primary,
        "--secondary": theme.colors.secondary,
        "--background": theme.colors.background,
        "--foreground": theme.colors.text,
        "--accent": theme.colors.accent,
        "--font-heading": fontStack(theme.fonts.heading),
        "--font-body": fontStack(theme.fonts.body),
        "--font-ui": fontStack(theme.fonts.ui ?? theme.fonts.body),
    } as CSSProperties;
}
