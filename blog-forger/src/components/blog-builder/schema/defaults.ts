import type { ComponentType } from "../types";
import { COMPONENT_SCHEMA } from "./components";

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Deep merge for plain objects; arrays and primitives from `override` win. */
function mergeDeep<T extends Record<string, unknown>>(
  base: T,
  override: Record<string, unknown>
): T {
  const out: Record<string, unknown> = { ...base };
  for (const key of Object.keys(override)) {
    const b = out[key];
    const o = override[key];
    out[key] = isPlainObject(b) && isPlainObject(o) ? mergeDeep(b, o) : o;
  }
  return out as T;
}

const clone = <T>(value: T): T =>
  typeof structuredClone === "function"
    ? structuredClone(value)
    : (JSON.parse(JSON.stringify(value)) as T);

/** Fresh default props for a newly created component. */
export function makeDefaultProps(type: ComponentType): Record<string, unknown> {
  const entry = COMPONENT_SCHEMA[type];
  const props = entry ? clone(entry.defaults) : {};
  // Lists of recipes/categories fill themselves from the blog out of the box
  // (the owner can switch a block to manual items in its settings).
  const autoLimit: Partial<Record<ComponentType, number | undefined>> = {
    "recipe-grid": 9,
    "recipe-list": 6,
    "blog-list": 6,
    "category-tags": undefined,
    "category-cards": undefined,
    "popular-recipes": undefined,
    pagination: undefined,
  };
  if (type in autoLimit) {
    const limit = autoLimit[type];
    props.binding = {
      mode: "query",
      query: limit ? { limit } : {},
    };
  }
  return props;
}

/**
 * Merge stored props over the component's schema defaults so the preview and
 * panel always have a complete prop set (back-compat for older saved content).
 */
export function mergeWithDefaults(
  type: ComponentType,
  props: Record<string, unknown> | undefined
): Record<string, unknown> {
  const entry = COMPONENT_SCHEMA[type];
  const defaults = entry ? clone(entry.defaults) : {};
  return mergeDeep(defaults, props ?? {});
}
