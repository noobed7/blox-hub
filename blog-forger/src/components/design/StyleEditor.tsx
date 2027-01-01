import { useState } from "react";
import { BLOG_PARTS, blockParts, type BlockStyle, type Design, type PartName, type StyleProp } from "@style";
import { cn } from "@/lib/utils";
import { PROP_GROUPS, StyleControl } from "./StyleControls";
import { readStyle, setStyle, withDesignStyles, type Scope, type Screen } from "./styleModel";

export interface StyleEditorProps {
  design: Design;
  onDesignChange: (design: Design) => void;
  screen: Screen;
  onScreenChange: (screen: Screen) => void;
}

interface Props extends StyleEditorProps {
  block: { id: string; type: string; label: string; styles?: BlockStyle };
  onBlockStyles: (styles: BlockStyle | undefined) => void;
}

const segment = (active: boolean) =>
  cn(
    "min-h-11 flex-1 rounded-md px-2 text-sm",
    active ? "bg-background font-medium text-foreground shadow-sm" : "text-muted-foreground"
  );

/** Styles of one block, of all blocks like it, or of the whole blog. */
export const StyleEditor = ({ block, onBlockStyles, design, onDesignChange, screen, onScreenChange }: Props) => {
  const parts = blockParts(block.type);
  const [partName, setPartName] = useState<PartName>("root");
  const [chosenScope, setScope] = useState<Scope>("block");
  const part = parts.find((p) => p.name === partName) ?? parts[0];
  if (!part) return null;

  const blogPart = BLOG_PARTS.find((p) => p.name === part.name);
  const scope: Scope = chosenScope === "blog" && !blogPart ? "block" : chosenScope;
  const levels: Record<Scope, BlockStyle | undefined> = { block: block.styles, type: design.types?.[block.type], blog: design.parts };
  const allowed = scope === "blog" ? part.props.filter((p) => blogPart!.props.includes(p)) : part.props;

  const write = (styles: BlockStyle | undefined) => {
    if (scope === "block") onBlockStyles(styles);
    else onDesignChange(withDesignStyles(design, scope === "type" ? block.type : null, styles));
  };

  const change = (prop: StyleProp, value: unknown) => {
    let next = setStyle(levels[scope], part.name, screen, prop, value);
    // A border colour or line style alone would not show.
    if (value !== undefined && (prop === "borderColor" || prop === "borderStyle") && part.name !== "line" &&
        allowed.includes("borderWidth") && !readStyle(next, part.name, screen, "borderWidth")) {
      next = setStyle(next, part.name, screen, "borderWidth", 1);
    }
    write(next);
  };

  const note = (prop: StyleProp) => {
    const own = readStyle(levels[scope], part.name, screen, prop);
    if (scope !== "block" && readStyle(levels.block, part.name, screen, prop) !== undefined) {
      return "This block has its own value, so a change here does not show on it.";
    }
    if (scope === "blog" && readStyle(levels.type, part.name, screen, prop) !== undefined) {
      return `All ${block.label} blocks have their own value, so a change here does not show on them.`;
    }
    if (own !== undefined) return undefined;
    if (scope === "block" && readStyle(levels.type, part.name, screen, prop) !== undefined) return `Set for all ${block.label} blocks.`;
    if (scope !== "blog" && readStyle(levels.blog, part.name, screen, prop) !== undefined) return "Set for the whole blog.";
    return undefined;
  };

  /** The element of this part on the canvas. */
  const selector = (part.within ?? (part.name === "root" ? [""] : [`[data-bf-part="${part.name}"]`])).map(
    (s) => `#blog-builder-canvas [data-bf-id="${block.id}"]${s ? ` ${s}` : ""}`
  );
  const current = (prop: StyleProp) => () => {
    const css: Partial<Record<StyleProp, "fontSize" | "paddingLeft" | "paddingTop" | "borderTopLeftRadius" | "width">> = {
      fontSize: "fontSize", paddingX: "paddingLeft", paddingY: "paddingTop", radius: "borderTopLeftRadius", size: "width",
    };
    const element = document.querySelector(selector.join(","));
    const property = css[prop];
    if (!element || !property) return undefined;
    const n = parseFloat(getComputedStyle(element)[property]);
    return Number.isFinite(n) ? Math.round(n) : undefined;
  };

  return (
    <div className="space-y-4">
      <style>{`${selector.join(",")}{outline:2px dashed #7c3aed;outline-offset:1px}`}</style>

      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1" role="group" aria-label="Part of the block">
        {parts.map((p) => (
          <button
            key={p.name}
            type="button"
            aria-pressed={p.name === part.name}
            onClick={() => setPartName(p.name)}
            className={cn(
              "min-h-11 shrink-0 whitespace-nowrap rounded-full border px-4 text-sm",
              p.name === part.name ? "border-violet-600 bg-violet-600 text-white" : "border-border bg-background"
            )}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="space-y-2 rounded-lg bg-muted p-1">
        <div className="flex gap-1" role="group" aria-label="What to change">
          <button type="button" className={segment(scope === "block")} aria-pressed={scope === "block"} onClick={() => setScope("block")}>
            This block
          </button>
          <button type="button" className={segment(scope === "type")} aria-pressed={scope === "type"} onClick={() => setScope("type")}>
            All like this
          </button>
          {blogPart && (
            <button type="button" className={segment(scope === "blog")} aria-pressed={scope === "blog"} onClick={() => setScope("blog")}>
              Whole blog
            </button>
          )}
        </div>
        <div className="flex gap-1" role="group" aria-label="Screens">
          <button type="button" className={segment(screen === "base")} aria-pressed={screen === "base"} onClick={() => onScreenChange("base")}>
            All screens
          </button>
          <button type="button" className={segment(screen === "wide")} aria-pressed={screen === "wide"} onClick={() => onScreenChange("wide")}>
            Computer only
          </button>
        </div>
      </div>

      {scope !== "block" && (
        <p className="rounded-md border border-amber-500/60 bg-amber-50 p-2 text-xs text-amber-950">
          {scope === "type" ? `Changes every ${block.label} block` : `Changes "${blogPart!.label.toLowerCase()}" everywhere`} on
          every page, as soon as you save.
        </p>
      )}

      {PROP_GROUPS.map((group) => {
        const props = group.props.filter((p) => allowed.includes(p));
        if (!props.length) return null;
        return (
          <details key={`${part.name}-${group.label}`} open={group.label !== "Box" || part.name === "root" || part.name === "image"} className="border-t border-border">
            <summary className="flex min-h-11 cursor-pointer items-center text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {group.label}
            </summary>
            <div className="space-y-4 pb-2">
              {props.map((prop) => (
                <StyleControl
                  key={prop}
                  prop={prop}
                  value={readStyle(levels[scope], part.name, screen, prop)}
                  onChange={(value) => change(prop, value)}
                  design={design}
                  current={current(prop)}
                  note={note(prop)}
                />
              ))}
            </div>
          </details>
        );
      })}

      {levels[scope]?.[part.name] && (
        <button
          type="button"
          className="min-h-11 w-full rounded-md border border-border text-sm"
          onClick={() => {
            const next = { ...levels[scope] };
            delete next[part.name];
            write(Object.keys(next).length ? next : undefined);
          }}
        >
          Reset "{part.label}"
        </button>
      )}
    </div>
  );
};
