import type { BlockTransform } from "./stored-blocks";

/** Blocks that used to keep their look under `style`, the key of the universal style object. */
const VARIANT_BLOCKS = new Set(["navigation", "search-bar", "category-tags", "pagination", "divider"]);

const INDEX_KEY = /^\d+$/;

/**
 * Moves the block's look to `variant`. Editing a universal style setting used to
 * spread the look string into `style` as {"0":"p","1":"i",...}; those keys are
 * joined back and the real style settings are kept.
 */
export const blockVariants: BlockTransform = ({ type, props }) => {
    if (!VARIANT_BLOCKS.has(type)) return null;
    const { style, ...rest } = props;
    let variant: string;
    let kept: Record<string, unknown> | undefined;
    if (typeof style === "string") {
        variant = style;
    } else if (style && typeof style === "object" && !Array.isArray(style)) {
        const entries = Object.entries(style);
        const chars = entries.filter(([k]) => INDEX_KEY.test(k)).sort(([a], [b]) => Number(a) - Number(b));
        if (chars.length === 0) return null;
        variant = chars.map(([, v]) => String(v)).join("");
        const others = entries.filter(([k]) => !INDEX_KEY.test(k));
        if (others.length) kept = Object.fromEntries(others);
    } else {
        return null;
    }
    // "sm" was the only and unchosen default of category tags; drop it so the
    // new, larger default applies. Only blocks in the old format are touched, so
    // a "sm" picked later stays.
    if (type === "category-tags" && rest.textSize === "sm") delete rest.textSize;
    return {
        type,
        props: {
            ...rest,
            ...(rest.variant === undefined && variant ? { variant } : {}),
            ...(kept ? { style: kept } : {}),
        },
    };
};
