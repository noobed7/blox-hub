import type { ComponentType } from "../types";
import { COMPONENT_DEFAULTS } from "./components";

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

/**
 * Merge stored props over the component's schema defaults so the renderer always
 * has a complete prop set (back-compat for older saved content).
 */
export function mergeWithDefaults(
    type: ComponentType,
    props: Record<string, unknown> | undefined
): Record<string, unknown> {
    const defaults = COMPONENT_DEFAULTS[type] ? clone(COMPONENT_DEFAULTS[type]) : {};
    return mergeDeep(defaults, props ?? {});
}
