import type { BlockStyle, Design, PartName, StyleProp, StyleValues } from "@style";

/** Which elements an edit applies to. */
export type Scope = "block" | "type" | "blog";
/** "base" is every screen; "wide" only computers and tablets. */
export type Screen = "base" | "wide";

const put = (values: StyleValues | undefined, prop: StyleProp, value: unknown): StyleValues | undefined => {
  const next = { ...values } as Record<string, unknown>;
  if (value === undefined) delete next[prop];
  else next[prop] = value;
  return Object.keys(next).length ? (next as StyleValues) : undefined;
};

/**
 * Sets or clears one value, dropping anything left empty. A value for every
 * screen also replaces the computer-only one, so the change is visible there.
 */
export const setStyle = (
  styles: BlockStyle | undefined,
  part: PartName,
  screen: Screen,
  prop: StyleProp,
  value: unknown
): BlockStyle | undefined => {
  const current = styles?.[part];
  const base = screen === "base" ? put(current?.base, prop, value) : current?.base;
  const wide = put(current?.wide, prop, screen === "wide" ? value : undefined);
  const next: BlockStyle = { ...styles };
  if (base || wide) next[part] = { ...(base && { base }), ...(wide && { wide }) };
  else delete next[part];
  return Object.keys(next).length ? next : undefined;
};

/** The value in effect on that screen at one level. */
export const readStyle = (styles: BlockStyle | undefined, part: PartName, screen: Screen, prop: StyleProp) =>
  (screen === "wide" ? styles?.[part]?.wide?.[prop] : undefined) ?? styles?.[part]?.base?.[prop];

/** The design with the styles of one block type, or of the whole blog, replaced. */
export const withDesignStyles = (design: Design, type: string | null, styles: BlockStyle | undefined): Design => {
  const next: Design = { ...design };
  if (type === null) {
    if (styles) next.parts = styles;
    else delete next.parts;
    return next;
  }
  const types = { ...design.types };
  if (styles) types[type] = styles;
  else delete types[type];
  if (Object.keys(types).length) next.types = types;
  else delete next.types;
  return next;
};
