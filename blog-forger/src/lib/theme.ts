import type { Theme } from "@/components/blog-builder/types";
import type { ThemeOverrides } from "@/lib/api/types";

/** Font keys and stacks; same as backend/src/render/themes.ts (FONT_STACKS). */
export const FONT_OPTIONS: { key: string; label: string; stack: string }[] = [
  { key: "serif", label: "Serif (Lora)", stack: "Lora, serif" },
  { key: "sans-serif", label: "Sans-serif (Inter)", stack: "Inter, sans-serif" },
  { key: "literata", label: "Literata", stack: "Literata, serif" },
  { key: "jost", label: "Jost", stack: "Jost, sans-serif" },
  { key: "playfair", label: "Playfair Display", stack: '"Playfair Display", serif' },
];

export const BODY_WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900] as const;

export const fontStack = (key: string | undefined): string =>
  FONT_OPTIONS.find((f) => f.key === key)?.stack ?? "Inter, sans-serif";

/** A preset with the blog's overrides on top; unset values keep the preset's. */
export const withOverrides = (theme: Theme, overrides?: ThemeOverrides | null): Theme => ({
  ...theme,
  colors: { ...theme.colors, ...(overrides?.colors ?? {}) },
  fonts: { ...theme.fonts, ...(overrides?.fonts ?? {}) },
});

/** Sets the theme's CSS variables on an element, as the public renderer does. */
export const applyThemeToElement = (
  element: HTMLElement,
  theme: Theme,
  overrides?: ThemeOverrides | null
) => {
  const t = withOverrides(theme, overrides);
  element.style.setProperty("--primary", t.colors.primary);
  element.style.setProperty("--secondary", t.colors.secondary);
  element.style.setProperty("--background", t.colors.background);
  element.style.setProperty("--foreground", t.colors.text);
  element.style.setProperty("--accent", t.colors.accent);
  element.style.setProperty("--font-heading", fontStack(t.fonts.heading));
  element.style.setProperty("--font-body", fontStack(t.fonts.body));
  element.style.setProperty("--font-ui", fontStack(t.fonts.ui ?? t.fonts.body));
  element.style.fontWeight = t.fonts.bodyWeight ? String(t.fonts.bodyWeight) : "";
};

/** "H S% L%" (the stored format) to "#rrggbb" for a colour input. */
export const hslToHex = (triplet: string): string => {
  const m = /^(\d+(?:\.\d+)?) (\d+(?:\.\d+)?)% (\d+(?:\.\d+)?)%$/.exec(triplet.trim());
  if (!m) return "#000000";
  const h = Number(m[1]);
  const s = Number(m[2]) / 100;
  const l = Number(m[3]) / 100;
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    const v = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(v * 255).toString(16).padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
};

/** "#rrggbb" to the stored "H S% L%" format (at most two decimals). */
export const hexToHsl = (hex: string): string => {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "0 0% 0%";
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  const round = (v: number) => Math.round(v * 100) / 100;
  return `${round(h)} ${round(s * 100)}% ${round(l * 100)}%`;
};
