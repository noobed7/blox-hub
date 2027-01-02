import { isValidValue } from "@/render/style";
import type { BlockTransform } from "./stored-blocks";

/**
 * Moves the old per-block size, shape and column settings to the size settings
 * of the block's style. Values equal to the old defaults are dropped so that
 * they do not override the blog's design.
 */

type Props = Record<string, unknown>;

const isRecord = (v: unknown): v is Props => typeof v === "object" && v !== null && !Array.isArray(v);

const LEGACY: Record<string, string[]> = {
    header: ["logoSize"],
    "image-block": ["size"],
    "image-gallery": ["columns"],
    "category-cards": ["columns"],
    "recipe-grid": ["columns", "imageShape"],
    "recipe-list": ["imageShape"],
    "author-bio": ["imageSize", "imageShape"],
};

/** A setting with the same value on phones and computers. */
const both = (prop: string, value: number | undefined): Props => (value === undefined ? {} : { [prop]: value, [`${prop}Phone`]: value });

const pick = <T>(map: Record<string, T>, key: unknown): T | undefined =>
    Object.prototype.hasOwnProperty.call(map, String(key)) ? map[String(key)] : undefined;

/** Old column count -> cards per row; the defaults of each block are left unset. */
const PER_ROW: Record<string, Record<string, Props>> = {
    "recipe-grid": { "1": { perRow: 1, itemWidth: 352 }, "2": { perRow: 2 }, "4": { perRow: 4, perRowPhone: 2 } },
    "image-gallery": { "2": { perRow: 2 }, "3": { perRow: 3 } },
    "category-cards": { "1": { perRow: 1, perRowPhone: 1, ratio: 1 }, "2": { perRow: 2 }, "4": { perRow: 4 } },
};

const sizes = (type: string, props: Props): Props => {
    switch (type) {
        case "header":
            return both("imageHeight", pick({ sm: 24, lg: 40, xl: 48 }, props.logoSize));
        case "image-block":
            // "Full" and "large" were already the full width of a phone.
            if (props.size === "small") return both("itemWidth", 320);
            if (props.size === "large") return { itemWidth: 672 };
            return props.size === "full" ? { itemWidth: 1600 } : {};
        case "author-bio": {
            const shape = pick({ rounded: "rounded", square: "sharp" }, props.imageShape);
            return { ...both("itemWidth", pick({ sm: 64, lg: 112, xl: 144 }, props.imageSize)), ...(shape && { photoShape: shape }) };
        }
        default:
            return {
                ...pick(PER_ROW[type] ?? {}, props.columns),
                ...(props.imageShape === "square" ? { ratio: 1 } : {}),
            };
    }
};

export const blockSizes: BlockTransform = ({ type, props }) => {
    const legacy = (LEGACY[type] ?? []).filter((key) => key in props);
    if (legacy.length === 0) return null;

    const moved = Object.fromEntries(Object.entries(sizes(type, props)).filter(([k, v]) => isValidValue(k, v)));
    const next: Props = { ...props };
    for (const key of legacy) delete next[key];
    // One column was the look with the name in the corner.
    if (type === "category-cards" && Number(props.columns) === 1) next.labelStyle = "corner";

    if (Object.keys(moved).length) {
        const styles = isRecord(props.styles) ? props.styles : {};
        const root = isRecord(styles.root) ? styles.root : {};
        const base = isRecord(root.base) ? root.base : {};
        next.styles = { ...styles, root: { ...root, base: { ...moved, ...base } } };
    }
    return { type, props: next };
};
