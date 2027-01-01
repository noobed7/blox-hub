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
        id: "midnight",
        name: "Midnight",
        colors: { primary: "220 80% 60%", secondary: "220 30% 20%", background: "220 30% 10%", text: "220 20% 95%", accent: "260 70% 60%" },
        fonts: { heading: "sans-serif", body: "sans-serif" },
    },
];

/**
 * Produces the CSS-variable overrides for a theme id, matching how the builder
 * applies a theme to its canvas (applyThemeToElement).
 */
export function themeToCssVars(themeId: string | null | undefined): CSSProperties {
    const theme = themes.find((t) => t.id === (themeId || "default")) ?? themes[0];
    return {
        "--primary": theme.colors.primary,
        "--secondary": theme.colors.secondary,
        "--background": theme.colors.background,
        "--foreground": theme.colors.text,
        "--accent": theme.colors.accent,
        "--font-heading": theme.fonts.heading === "serif" ? "Lora, serif" : "Inter, sans-serif",
        "--font-body": theme.fonts.body === "serif" ? "Lora, serif" : "Inter, sans-serif",
    } as CSSProperties;
}
