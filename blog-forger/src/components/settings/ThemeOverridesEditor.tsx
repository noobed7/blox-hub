import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RotateCcw } from "lucide-react";
import { themes } from "@/components/blog-builder/ThemeSelector";
import type { ThemeOverrides } from "@/lib/api/types";
import { BODY_WEIGHTS, FONT_OPTIONS, hexToHsl, hslToHex } from "@/lib/theme";

type ColorKey = "primary" | "secondary" | "background" | "text" | "accent";
type FontKey = "heading" | "body" | "ui";

const COLORS: { key: ColorKey; label: string }[] = [
  { key: "primary", label: "Primary" },
  { key: "secondary", label: "Secondary" },
  { key: "background", label: "Background" },
  { key: "text", label: "Text" },
  { key: "accent", label: "Accent" },
];

const FONTS: { key: FontKey; label: string }[] = [
  { key: "heading", label: "Headings" },
  { key: "body", label: "Body text" },
  { key: "ui", label: "Labels and navigation" },
];

// Radix Select items cannot use an empty string value.
const UNSET = "__theme_default__";

const preset = themes[0];

interface Props {
  value: ThemeOverrides | null;
  onChange: (next: ThemeOverrides | null) => void;
}

/** Drops empty groups so a fully reset editor stores nothing. */
const tidy = (next: ThemeOverrides): ThemeOverrides | null => {
  const out: ThemeOverrides = {};
  if (next.colors && Object.keys(next.colors).length) out.colors = next.colors;
  if (next.fonts && Object.keys(next.fonts).length) out.fonts = next.fonts;
  return Object.keys(out).length ? out : null;
};

const ResetButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <Button
    type="button"
    variant="ghost"
    size="sm"
    className="min-h-11 shrink-0 px-3"
    onClick={onClick}
    aria-label={`Reset ${label} to theme default`}
  >
    <RotateCcw className="mr-1.5 h-4 w-4" />
    Reset
  </Button>
);

export const ThemeOverridesEditor = ({ value, onChange }: Props) => {
  const colors = value?.colors ?? {};
  const fonts = value?.fonts ?? {};

  const setColor = (key: ColorKey, hsl: string | undefined) => {
    const next = { ...colors };
    if (hsl === undefined) delete next[key];
    else next[key] = hsl;
    onChange(tidy({ ...value, colors: next }));
  };

  const setFont = (key: FontKey | "bodyWeight", v: string | number | undefined) => {
    const next: NonNullable<ThemeOverrides["fonts"]> = { ...fonts };
    if (v === undefined) delete next[key];
    else (next as Record<string, string | number>)[key] = v;
    onChange(tidy({ ...value, fonts: next }));
  };

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <h3 className="text-sm font-semibold">Colours</h3>
        {COLORS.map(({ key, label }) => {
          const custom = colors[key];
          return (
            <div key={key} className="flex items-center gap-3">
              <input
                id={`theme-color-${key}`}
                type="color"
                className="h-11 w-14 shrink-0 cursor-pointer rounded-md border bg-transparent p-1"
                value={hslToHex(custom ?? preset.colors[key])}
                onChange={(e) => setColor(key, hexToHsl(e.target.value))}
              />
              <div className="min-w-0 flex-1">
                <Label htmlFor={`theme-color-${key}`}>{label}</Label>
                <p className="truncate text-xs text-muted-foreground">
                  {custom ? `Custom: ${custom}` : "Theme default"}
                </p>
              </div>
              {custom && <ResetButton label={label} onClick={() => setColor(key, undefined)} />}
            </div>
          );
        })}
      </div>

      <div className="space-y-4">
        <h3 className="text-sm font-semibold">Fonts</h3>
        {FONTS.map(({ key, label }) => (
          <div key={key} className="flex items-end gap-3">
            <div className="min-w-0 flex-1 space-y-2">
              <Label htmlFor={`theme-font-${key}`}>{label}</Label>
              <Select
                value={fonts[key] ?? UNSET}
                onValueChange={(v) => setFont(key, v === UNSET ? undefined : v)}
              >
                <SelectTrigger id={`theme-font-${key}`} className="min-h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={UNSET}>Theme default</SelectItem>
                  {FONT_OPTIONS.map((f) => (
                    <SelectItem key={f.key} value={f.key}>
                      {f.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {fonts[key] && <ResetButton label={label} onClick={() => setFont(key, undefined)} />}
          </div>
        ))}

        <div className="flex items-end gap-3">
          <div className="min-w-0 flex-1 space-y-2">
            <Label htmlFor="theme-font-weight">Body text weight</Label>
            <Select
              value={fonts.bodyWeight ? String(fonts.bodyWeight) : UNSET}
              onValueChange={(v) => setFont("bodyWeight", v === UNSET ? undefined : Number(v))}
            >
              <SelectTrigger id="theme-font-weight" className="min-h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={UNSET}>Theme default</SelectItem>
                {BODY_WEIGHTS.map((w) => (
                  <SelectItem key={w} value={String(w)}>
                    {w}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {fonts.bodyWeight && (
            <ResetButton label="body text weight" onClick={() => setFont("bodyWeight", undefined)} />
          )}
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        These values apply on top of whichever theme each page uses. Save to publish them.
      </p>
    </div>
  );
};
