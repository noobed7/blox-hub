/**
 * Field definitions used to describe, per component, which props are editable
 * and how. The Property Panel renders its controls from these definitions, so
 * adding/adjusting customization is a matter of editing the schema rather than
 * writing bespoke panel JSX.
 */

export type FieldControl =
  | "text"
  | "textarea"
  | "richtext"
  | "number"
  | "slider"
  | "select"
  | "color"
  | "switch"
  | "image"
  | "list";

export interface SelectOption {
  label: string;
  value: string | number;
}

interface BaseField {
  /** Prop key. Supports dotted paths for nested values (e.g. `recipe.image`). */
  key: string;
  label: string;
  control: FieldControl;
  /** Section the field is grouped under in the panel (defaults to "Content"). */
  group?: string;
  help?: string;
  placeholder?: string;
}

export interface SelectFieldDef extends BaseField {
  control: "select";
  options: SelectOption[];
}

export interface NumberFieldDef extends BaseField {
  control: "number" | "slider";
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
}

export interface ListFieldDef extends BaseField {
  control: "list";
  itemFields: FieldDef[];
  newItem: () => Record<string, unknown>;
  itemLabel?: (item: Record<string, unknown>, index: number) => string;
  addLabel?: string;
}

export interface SimpleFieldDef extends BaseField {
  control: "text" | "textarea" | "richtext" | "color" | "switch" | "image";
}

export type FieldDef =
  | SelectFieldDef
  | NumberFieldDef
  | ListFieldDef
  | SimpleFieldDef;

/** Immutable get by dotted path (numeric segments index into arrays). */
export function getByPath(obj: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((acc, key) => {
    if (acc == null) return undefined;
    const idx = /^\d+$/.test(key) ? Number(key) : key;
    return (acc as Record<string | number, unknown>)[idx];
  }, obj);
}

/** Immutable set by dotted path, creating intermediate objects/arrays. */
export function setByPath(
  obj: Record<string, unknown>,
  path: string,
  value: unknown
): Record<string, unknown> {
  const parts = path.split(".");
  const root: Record<string, unknown> = Array.isArray(obj)
    ? ([...(obj as unknown[])] as unknown as Record<string, unknown>)
    : { ...(obj ?? {}) };

  let cursor: Record<string | number, unknown> = root as Record<
    string | number,
    unknown
  >;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = /^\d+$/.test(parts[i]) ? Number(parts[i]) : parts[i];
    const child = cursor[key];
    const cloned = Array.isArray(child)
      ? [...(child as unknown[])]
      : // A string here must not be spread into {0:..,1:..}.
      child && typeof child === "object"
        ? { ...(child as Record<string, unknown>) }
        : {};
    cursor[key] = cloned;
    cursor = cloned as Record<string | number, unknown>;
  }
  const last = parts[parts.length - 1];
  cursor[/^\d+$/.test(last) ? Number(last) : last] = value;
  return root;
}
