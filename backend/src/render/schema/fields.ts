/**
 * Field definitions shared with the admin builder. On the public renderer only
 * the type information and dotted-path helpers are used (no panel is rendered),
 * but the schema is kept identical so defaults stay in sync.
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
    key: string;
    label: string;
    control: FieldControl;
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

export function getByPath(obj: unknown, path: string): unknown {
    return path.split(".").reduce<unknown>((acc, key) => {
        if (acc == null) return undefined;
        const idx = /^\d+$/.test(key) ? Number(key) : key;
        return (acc as Record<string | number, unknown>)[idx];
    }, obj);
}
