import { useState } from "react";
import { RotateCcw } from "lucide-react";
import {
  BLOG_PARTS, LAYOUT_DEFAULTS, SIZE_PRESETS, blockParts,
  type BlockStyle, type NumberProp, type StyleProp,
} from "@style";
import { chip, NumberControl, PROP_LABELS } from "./StyleControls";
import type { StyleEditorProps } from "./StyleEditor";
import { readStyle, setStyle, withDesignStyles, type Scope } from "./styleModel";

interface Props extends StyleEditorProps {
  block: { id: string; type: string; label: string; styles?: BlockStyle };
  onBlockStyles: (styles: BlockStyle | undefined) => void;
}

type Device = "phone" | "computer";

const SIZE_NAMES = ["Small", "Medium", "Large", "Extra large"];

/** What the exact control under the size buttons changes, per kind of block. */
const SIZE_LABELS: Record<string, string> = {
  header: "Logo height", hero: "Section height", "text-block": "Width of pictures in the text",
  "image-block": "Picture width, share of the block", newsletter: "Picture width, share of the block",
  "recipe-details": "Photo width, share of the block", "image-gallery": "Widest a picture gets",
  "category-cards": "Widest a tile gets", "recipe-grid": "Widest a card gets", "recipe-list": "Picture width",
  "popular-recipes": "Thumbnail size", sidebar: "About photo size", "author-bio": "Photo size",
};

const SHAPES = [["circle", "Circle"], ["rounded", "Rounded"], ["sharp", "Square"]] as const;

/** Sizes of one block, of all blocks like it, or of the whole blog, for phones or computers. */
export const SizePanel = ({ block, onBlockStyles, design, onDesignChange, onScreenChange }: Props) => {
  const own = blockParts(block.type).find((p) => p.name === "root");
  const [device, setDevice] = useState<Device>(() => (window.matchMedia?.("(min-width: 768px)").matches ? "computer" : "phone"));
  const [chosenScope, setScope] = useState<Scope>("block");
  if (!own?.props.includes("blockWidth")) return null;

  const levels: Record<Scope, BlockStyle | undefined> = { block: block.styles, type: design.types?.[block.type], blog: design.parts };
  const blogProps = BLOG_PARTS.find((p) => p.name === "root")!.props;
  const scope = chosenScope;
  const suffix = device === "phone" ? "Phone" : "";
  const defaults = LAYOUT_DEFAULTS[block.type] ?? {};
  const has = (prop: StyleProp) => own.props.includes(prop) && (scope !== "blog" || blogProps.includes(prop));

  /** The value in effect at the chosen level: its own, else the one it inherits. */
  const read = (prop: StyleProp) =>
    [levels.block, levels.type, levels.blog]
      .slice(scope === "block" ? 0 : scope === "type" ? 1 : 2)
      .map((styles) => readStyle(styles, "root", "base", prop))
      .find((v) => v !== undefined);

  const write = (prop: StyleProp, value: unknown) => {
    const next = setStyle(levels[scope], "root", "base", prop, value);
    if (scope === "block") onBlockStyles(next);
    else onDesignChange(withDesignStyles(design, scope === "type" ? block.type : null, next));
  };

  const note = (prop: StyleProp) => {
    if (scope !== "block" && readStyle(levels.block, "root", "base", prop) !== undefined) {
      return "This block has its own value, so a change here does not show on it.";
    }
    if (readStyle(levels[scope], "root", "base", prop) !== undefined) return undefined;
    if (scope === "block" && readStyle(levels.type, "root", "base", prop) !== undefined) return `Set for all ${block.label} blocks.`;
    if (scope !== "blog" && readStyle(levels.blog, "root", "base", prop) !== undefined) return "Set for the whole blog.";
    return undefined;
  };

  /** One setting with its name, reset button and note. */
  const field = (prop: StyleProp, title: string, control: React.ReactNode) => (
    <div className="space-y-1" role="group" aria-label={title}>
      <div className="flex min-h-11 items-center justify-between gap-2">
        <span className="text-sm font-medium">{title}</span>
        {readStyle(levels[scope], "root", "base", prop) !== undefined && (
          <button type="button" className="inline-flex min-h-11 items-center gap-1 px-2 text-xs text-muted-foreground" onClick={() => write(prop, undefined)}>
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
        )}
      </div>
      {control}
      {note(prop) && <p className="text-xs text-muted-foreground">{note(prop)}</p>}
    </div>
  );

  const number = (name: string, title: string, options: { start?: number; perScreen?: boolean; presets?: [number, string][] } = {}) => {
    const prop = `${name}${options.perScreen === false ? "" : suffix}` as NumberProp;
    if (!has(prop)) return null;
    return field(prop, title, (
      <NumberControl
        prop={prop}
        label={title}
        value={read(prop)}
        onChange={(v) => write(prop, v)}
        current={options.start === undefined ? undefined : () => options.start}
        presets={options.presets}
      />
    ));
  };

  const sizes = SIZE_PRESETS[block.type];
  const sizeProp = sizes ? (`${sizes.prop}${suffix}` as NumberProp) : undefined;
  const values = sizes?.[device];
  const perRowName = block.type === "recipe-details" ? "Photos per row" : block.type === "image-gallery" ? "Pictures per row" : "Cards per row";

  const segment = (active: boolean) =>
    `min-h-11 flex-1 rounded-md px-2 text-sm ${active ? "bg-background font-medium text-foreground shadow-sm" : "text-muted-foreground"}`;

  return (
    <details open className="border-b border-border pb-3">
      <summary className="flex min-h-11 cursor-pointer items-center text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Size and layout
      </summary>
      <div className="space-y-4">
        <div className="space-y-1 rounded-lg bg-muted p-1">
          <div className="flex gap-1" role="group" aria-label="Screen to size">
            {(["phone", "computer"] as const).map((d) => (
              <button
                key={d}
                type="button"
                className={segment(device === d)}
                aria-pressed={device === d}
                onClick={() => {
                  setDevice(d);
                  onScreenChange(d === "computer" ? "wide" : "base");
                }}
              >
                {d === "phone" ? "On a phone" : "On a computer"}
              </button>
            ))}
          </div>
          <div className="flex gap-1" role="group" aria-label="Blocks to size">
            {(["block", "type", "blog"] as const).map((s) => (
              <button key={s} type="button" className={segment(scope === s)} aria-pressed={scope === s} onClick={() => setScope(s)}>
                {s === "block" ? "This block" : s === "type" ? "All like this" : "Whole blog"}
              </button>
            ))}
          </div>
        </div>
        {scope !== "block" && (
          <p className="rounded-md border border-amber-500/60 bg-amber-50 p-2 text-xs text-amber-950">
            {scope === "type" ? `Changes every ${block.label} block` : "Changes every block that has the setting"} on every page, once you publish.
          </p>
        )}

        {sizes && values && sizeProp && has(sizeProp) && field(sizeProp, "Size", (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-1.5">
              {SIZE_NAMES.map((name, i) => (
                <button key={name} type="button" className={chip(read(sizeProp) === values[i])} aria-pressed={read(sizeProp) === values[i]} onClick={() => write(sizeProp, values[i])}>
                  {name}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">{SIZE_LABELS[block.type]}</p>
            <NumberControl
              prop={sizeProp}
              label={SIZE_LABELS[block.type]}
              value={read(sizeProp)}
              onChange={(v) => write(sizeProp, v)}
              current={() => values[1]}
              presets={[]}
            />
          </div>
        ))}

        {number("ratio", "Picture shape (width to height)", { perScreen: false, start: defaults.ratio })}
        {has("photoShape") && field("photoShape", "Photo shape", (
          <div className="flex flex-wrap gap-1.5">
            {SHAPES.map(([value, name]) => {
              const active = (read("photoShape") ?? defaults.photoShape) === value;
              return (
                <button key={value} type="button" className={chip(active)} aria-pressed={active} onClick={() => write("photoShape", value)}>
                  {name}
                </button>
              );
            })}
          </div>
        ))}
        {number("perRow", perRowName, { start: device === "phone" ? defaults.perRowPhone : defaults.perRow })}
        {number("blockWidth", "Block width, share of the page or column")}

        <details>
          <summary className="flex min-h-11 cursor-pointer items-center text-sm text-muted-foreground">More size settings</summary>
          <div className="space-y-4">
            {sizes?.prop !== "imageHeight" && number("imageHeight", PROP_LABELS.imageHeight)}
            {sizes?.prop !== "itemWidth" && number("itemWidth", "Widest the picture gets")}
            {number("gap", "Space between")}
            {number("maxWidth", "Widest the block gets, all screens", { perScreen: false, presets: [[640, "Narrow"], [960, "Normal"], [1200, "Wide"]] })}
          </div>
        </details>
        <p className="text-xs text-muted-foreground">
          Phones and computers keep their own sizes; on phones everything starts at full width.
        </p>
      </div>
    </details>
  );
};
