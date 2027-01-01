import { Minus, Plus, RotateCcw } from "lucide-react";
import {
  COLOR_TOKENS, ENUM_PROPS, NUMBER_PROPS, themeCssVars,
  type ColorProp, type Design, type EnumProp, type NumberProp, type StyleProp,
} from "@style";
import { cn } from "@/lib/utils";

export const PROP_LABELS: Record<StyleProp, string> = {
  fontSize: "Text size", fontFamily: "Font", fontWeight: "Thickness", lineHeight: "Line spacing",
  letterSpacing: "Letter spacing", textAlign: "Alignment", textTransform: "Capitals", fontStyle: "Slant",
  textDecoration: "Underline", color: "Text colour", background: "Background", borderColor: "Border colour",
  borderWidth: "Border thickness", borderStyle: "Border line", radius: "Round corners", shadow: "Shadow",
  paddingX: "Inner space, sides", paddingY: "Inner space, top and bottom", marginY: "Space above and below",
  maxWidth: "Widest it gets", boxAlign: "Position", size: "Size",
};

export const PROP_GROUPS: { label: string; props: StyleProp[] }[] = [
  { label: "Text", props: ["fontSize", "fontFamily", "fontWeight", "textAlign", "lineHeight", "letterSpacing", "textTransform", "fontStyle", "textDecoration"] },
  { label: "Colour", props: ["color", "background", "borderColor"] },
  { label: "Box", props: ["size", "paddingY", "paddingX", "marginY", "maxWidth", "boxAlign", "radius", "borderWidth", "borderStyle", "shadow"] },
];

const PRESETS: Record<NumberProp, [number, string][]> = {
  fontSize: [[14, "S"], [16, "M"], [18, "L"], [22, "XL"], [28, "2XL"], [36, "3XL"]],
  fontWeight: [[300, "Light"], [400, "Normal"], [600, "Semi"], [700, "Bold"]],
  lineHeight: [[1.2, "Tight"], [1.5, "Normal"], [1.8, "Airy"]],
  letterSpacing: [[0, "Normal"], [0.05, "Wide"], [0.12, "Wider"]],
  paddingX: [[0, "None"], [8, "S"], [16, "M"], [24, "L"], [40, "XL"]],
  paddingY: [[0, "None"], [8, "S"], [16, "M"], [32, "L"], [56, "XL"]],
  marginY: [[0, "None"], [8, "S"], [16, "M"], [32, "L"]],
  borderWidth: [[0, "None"], [1, "Thin"], [2, "Medium"], [4, "Thick"]],
  radius: [[0, "Square"], [6, "Soft"], [16, "Round"], [999, "Pill"]],
  maxWidth: [[480, "Narrow"], [720, "Medium"], [960, "Wide"], [1200, "Extra"]],
  size: [[16, "S"], [20, "M"], [24, "L"], [32, "XL"]],
};

/** Where the stepper starts when nothing is set and the canvas cannot tell. */
const START: Record<NumberProp, number> = {
  fontSize: 16, fontWeight: 400, lineHeight: 1.5, letterSpacing: 0, paddingX: 16, paddingY: 16,
  marginY: 0, borderWidth: 0, radius: 8, maxWidth: 960, size: 20,
};

const OPTION_LABELS: Record<string, string> = {
  heading: "Headings", body: "Body", ui: "Labels", mono: "Code", left: "Left", center: "Center", right: "Right",
  none: "None", uppercase: "UPPERCASE", normal: "Upright", italic: "Italic", underline: "Underlined",
  solid: "Solid", dashed: "Dashed", dotted: "Dotted", sm: "Small", md: "Medium", lg: "Large",
};

const TOKEN_LABELS: Record<string, string> = {
  foreground: "Text", background: "Page", primary: "Main", "primary-foreground": "On main", secondary: "Second",
  "secondary-foreground": "On second", accent: "Accent", muted: "Soft", "muted-foreground": "Faded text",
  card: "Card", border: "Border", transparent: "Clear",
};

const chip = (active: boolean) =>
  cn(
    "min-h-11 min-w-11 rounded-md border px-3 text-sm",
    active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground"
  );

interface StyleControlProps {
  prop: StyleProp;
  value: unknown;
  onChange: (value: unknown) => void;
  design: Design;
  /** The number currently shown on screen, used as the stepper's starting point. */
  current?: () => number | undefined;
  /** Where the value comes from or why a change may not show. */
  note?: string;
}

const NumberControl = ({ prop, value, onChange, current }: StyleControlProps & { prop: NumberProp }) => {
  const { min, max, step, unit } = NUMBER_PROPS[prop];
  const set = (n: number) => onChange(Math.min(max, Math.max(min, Math.round(n * 100) / 100)));
  const nudge = (direction: 1 | -1) => set((typeof value === "number" ? value : current?.() ?? START[prop]) + direction * step);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {PRESETS[prop].map(([n, label]) => (
          <button key={n} type="button" className={chip(value === n)} aria-pressed={value === n} onClick={() => set(n)}>
            {label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <button type="button" className={chip(false)} aria-label={`Decrease ${PROP_LABELS[prop]}`} onClick={() => nudge(-1)}>
          <Minus className="mx-auto h-4 w-4" />
        </button>
        <span className="min-w-16 text-center text-sm tabular-nums">{typeof value === "number" ? `${value}${unit}` : "Default"}</span>
        <button type="button" className={chip(false)} aria-label={`Increase ${PROP_LABELS[prop]}`} onClick={() => nudge(1)}>
          <Plus className="mx-auto h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

const ColorControl = ({ prop, value, onChange, design }: StyleControlProps & { prop: ColorProp }) => {
  const vars = themeCssVars(design);
  const custom = typeof value === "string" && value.startsWith("#") ? value : null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {COLOR_TOKENS.filter((t) => t !== "transparent" || prop === "background").map((token) => (
        <button
          key={token}
          type="button"
          title={TOKEN_LABELS[token]}
          aria-label={`${PROP_LABELS[prop]}: ${TOKEN_LABELS[token]}`}
          aria-pressed={value === token}
          onClick={() => onChange(token)}
          className={cn("h-11 w-11 rounded-full border border-border", value === token && "ring-2 ring-primary ring-offset-2")}
          style={
            token === "transparent"
              ? { backgroundImage: "linear-gradient(45deg, transparent 47%, #dc2626 47% 53%, transparent 53%)" }
              : { backgroundColor: `hsl(${vars[`--${token}`]})` }
          }
        />
      ))}
      <label className={cn(chip(Boolean(custom)), "relative inline-flex cursor-pointer items-center gap-2")}>
        <span className="h-5 w-5 rounded-full border border-border" style={{ background: custom ?? "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)" }} />
        Any colour
        <input
          type="color"
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          value={custom ?? "#000000"}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
    </div>
  );
};

/** One setting with its reset button. */
export const StyleControl = (props: StyleControlProps) => {
  const { prop, value, onChange, note } = props;
  return (
    <div className="space-y-2">
      <div className="flex min-h-11 items-center justify-between gap-2">
        <span className="text-sm font-medium">{PROP_LABELS[prop]}</span>
        {value !== undefined && (
          <button type="button" className="inline-flex min-h-11 items-center gap-1 px-2 text-xs text-muted-foreground" onClick={() => onChange(undefined)}>
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
        )}
      </div>
      {prop in NUMBER_PROPS ? (
        <NumberControl {...props} prop={prop as NumberProp} />
      ) : prop in ENUM_PROPS ? (
        <div className="flex flex-wrap gap-1.5">
          {ENUM_PROPS[prop as EnumProp].map((option) => (
            <button key={option} type="button" className={chip(value === option)} aria-pressed={value === option} onClick={() => onChange(option)}>
              {prop === "textTransform" && option === "none" ? "As typed"
                : prop === "fontStyle" && option === "normal" ? "Upright"
                : OPTION_LABELS[option]}
            </button>
          ))}
        </div>
      ) : (
        <ColorControl {...props} prop={prop as ColorProp} />
      )}
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
    </div>
  );
};
