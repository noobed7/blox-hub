/**
 * Theme presets and the CSS variables a blog design turns into. Pure TypeScript:
 * imported by the public renderer and (through an alias) by the admin builder.
 */

export const FONT_KEYS = ["serif", "sans-serif", "literata", "jost", "playfair"] as const;
export type FontKey = (typeof FONT_KEYS)[number];

export const FONT_OPTIONS: { key: FontKey; label: string; stack: string }[] = [
    { key: "serif", label: "Serif (Lora)", stack: "Lora, serif" },
    { key: "sans-serif", label: "Sans-serif (Inter)", stack: "Inter, sans-serif" },
    { key: "literata", label: "Literata", stack: "Literata, serif" },
    { key: "jost", label: "Jost", stack: "Jost, sans-serif" },
    { key: "playfair", label: "Playfair Display", stack: '"Playfair Display", serif' },
];

export const fontStack = (key: string | undefined): string =>
    FONT_OPTIONS.find((f) => f.key === key)?.stack ?? "Inter, sans-serif";

export const BODY_WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900] as const;

/** Colours a preset defines ("H S% L%"). */
export const BASE_COLOR_KEYS = ["primary", "secondary", "background", "text", "accent"] as const;
/** Colours derived from those, which a blog may still set itself. */
export const EXTRA_COLOR_KEYS = ["card", "muted", "border"] as const;
export const COLOR_KEYS = [...BASE_COLOR_KEYS, ...EXTRA_COLOR_KEYS] as const;
export type ColorKey = (typeof COLOR_KEYS)[number];

export type ThemeColors = Record<(typeof BASE_COLOR_KEYS)[number], string> & Partial<Record<(typeof EXTRA_COLOR_KEYS)[number], string>>;
export interface ThemeFonts {
    heading: string;
    body: string;
    /** Small uppercase labels, navigation and chips. Defaults to the body font. */
    ui?: string;
    /** Weight of running text (100-900). Unset keeps the browser default (400). */
    bodyWeight?: number;
}
export interface Theme {
    id: string;
    name: string;
    colors: ThemeColors;
    fonts: ThemeFonts;
}

const preset = (id: string, name: string, [primary, secondary, background, text, accent]: string[], fonts: ThemeFonts): Theme => ({
    id,
    name,
    colors: { primary, secondary, background, text, accent },
    fonts,
});

const SERIF = { heading: "serif", body: "sans-serif" };
const SANS = { heading: "sans-serif", body: "sans-serif" };

export const themes: Theme[] = [
    preset("default", "Default", ["222.2 47.4% 11.2%", "210 40% 96.1%", "0 0% 100%", "222.2 47.4% 11.2%", "210 40% 96.1%"], SERIF),
    preset("forest", "Forest", ["142 70% 30%", "142 30% 90%", "60 20% 98%", "142 70% 15%", "142 50% 40%"], SERIF),
    preset("ocean", "Ocean", ["200 80% 40%", "200 30% 90%", "200 20% 98%", "200 80% 15%", "180 60% 45%"], SANS),
    preset("sunset", "Sunset", ["25 95% 53%", "25 30% 90%", "30 20% 98%", "25 80% 15%", "350 80% 55%"], SERIF),
    preset("lavender", "Lavender", ["270 60% 50%", "270 30% 92%", "270 20% 98%", "270 60% 15%", "300 50% 55%"], SERIF),
    // Dark-green heritage look: Literata body and headings, Jost for small caps labels.
    preset("heritage", "Heritage", ["167 68% 16%", "0 0% 96%", "0 0% 96.5%", "0 0% 0%", "172 49% 72%"], { heading: "literata", body: "literata", ui: "jost" }),
    // Display serif headings over a light-weight reading font, Jost for small labels.
    preset("editorial", "Editorial", ["0 0% 10%", "0 0% 95%", "0 0% 100%", "0 0% 10%", "12 55% 45%"], { heading: "playfair", body: "literata", ui: "jost", bodyWeight: 300 }),
    preset("midnight", "Midnight", ["220 80% 60%", "220 30% 20%", "220 30% 10%", "220 20% 95%", "260 70% 60%"], SANS),
];

export const findTheme = (id?: string | null): Theme => themes.find((t) => t.id === id) ?? themes[0];

/* --- colour helpers ------------------------------------------------------- */

const HSL_RE = /^(\d{1,3}(?:\.\d{1,2})?) (\d{1,3}(?:\.\d{1,2})?)% (\d{1,3}(?:\.\d{1,2})?)%$/;

export const isHslTriplet = (v: unknown): v is string => {
    const m = typeof v === "string" ? HSL_RE.exec(v) : null;
    return !!m && Number(m[1]) <= 360 && Number(m[2]) <= 100 && Number(m[3]) <= 100;
};

const rgbOf = (triplet: string): [number, number, number] => {
    const m = HSL_RE.exec(triplet);
    if (!m) return [0, 0, 0];
    const h = Number(m[1]);
    const s = Number(m[2]) / 100;
    const l = Number(m[3]) / 100;
    const a = s * Math.min(l, 1 - l);
    const channel = (n: number) => {
        const k = (n + h / 30) % 12;
        return (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255;
    };
    return [channel(0), channel(8), channel(4)];
};

const hslOf = ([r, g, b]: number[]): string => {
    const [rr, gg, bb] = [r / 255, g / 255, b / 255];
    const max = Math.max(rr, gg, bb);
    const min = Math.min(rr, gg, bb);
    const l = (max + min) / 2;
    const d = max - min;
    let h = 0;
    let s = 0;
    if (d !== 0) {
        s = d / (1 - Math.abs(2 * l - 1));
        if (max === rr) h = ((gg - bb) / d) % 6;
        else if (max === gg) h = (bb - rr) / d + 2;
        else h = (rr - gg) / d + 4;
        h = (h * 60 + 360) % 360;
    }
    const round = (v: number) => Math.round(v * 100) / 100;
    return `${round(h)} ${round(s * 100)}% ${round(l * 100)}%`;
};

export const hslToHex = (triplet: string): string =>
    `#${rgbOf(triplet).map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

export const hexToHsl = (hex: string): string => {
    const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) return "0 0% 0%";
    const n = parseInt(m[1], 16);
    return hslOf([(n >> 16) & 255, (n >> 8) & 255, n & 255]);
};

const luminance = (triplet: string) => {
    const [r, g, b] = rgbOf(triplet);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};
const mix = (a: string, b: string, amount: number) => {
    const from = rgbOf(a);
    const to = rgbOf(b);
    return hslOf(from.map((v, i) => v + (to[i] - v) * amount));
};
const textOn = (bg: string) => (luminance(bg) < 0.6 ? "0 0% 100%" : "0 0% 7%");

/* --- design -> variables -------------------------------------------------- */

export interface DesignTheme {
    preset?: string;
    colors?: Partial<Record<ColorKey, string>>;
    fonts?: Partial<ThemeFonts>;
}

/** The preset with the blog's own values on top; invalid stored values are ignored. */
export const resolveTheme = (design?: DesignTheme | null): Theme => {
    const base = findTheme(design?.preset);
    const colors: ThemeColors = { ...base.colors };
    for (const key of COLOR_KEYS) {
        const v = design?.colors?.[key];
        if (isHslTriplet(v)) colors[key] = v;
    }
    const fonts: ThemeFonts = { ...base.fonts };
    for (const key of ["heading", "body", "ui"] as const) {
        const v = design?.fonts?.[key];
        if (v && (FONT_KEYS as readonly string[]).includes(v)) fonts[key] = v;
    }
    const weight = design?.fonts?.bodyWeight;
    if (weight && (BODY_WEIGHTS as readonly number[]).includes(weight)) fonts.bodyWeight = weight;
    return { ...base, colors, fonts };
};

/** Every colour and font variable the blocks read, so nothing stays on the light defaults. */
export const themeCssVars = (design?: DesignTheme | null): Record<string, string> => {
    const { colors: c, fonts } = resolveTheme(design);
    const dark = luminance(c.background) < 0.5;
    const card = c.card ?? (dark ? mix(c.background, "0 0% 100%", 0.05) : "0 0% 100%");
    const muted = c.muted ?? c.secondary;
    const border = c.border ?? mix(c.background, c.text, 0.12);
    return {
        "--primary": c.primary,
        "--primary-foreground": textOn(c.primary),
        "--secondary": c.secondary,
        "--secondary-foreground": textOn(c.secondary),
        "--background": c.background,
        "--foreground": c.text,
        "--accent": c.accent,
        "--accent-foreground": textOn(c.accent),
        "--card": card,
        "--card-foreground": c.text,
        "--popover": card,
        "--popover-foreground": c.text,
        "--muted": muted,
        "--muted-foreground": mix(c.text, c.background, 0.35),
        "--border": border,
        "--input": border,
        "--ring": c.primary,
        "--font-heading": fontStack(fonts.heading),
        "--font-body": fontStack(fonts.body),
        "--font-ui": fontStack(fonts.ui ?? fonts.body),
    };
};

/** Style for the element that wraps a page: variables, page colours, body font and weight. */
export const pageStyle = (design?: DesignTheme | null): Record<string, string | number> => {
    const weight = resolveTheme(design).fonts.bodyWeight;
    return {
        ...themeCssVars(design),
        backgroundColor: "hsl(var(--background))",
        color: "hsl(var(--foreground))",
        fontFamily: "var(--font-body)",
        ...(weight ? { fontWeight: weight } : {}),
    };
};
