import type { BlockTransform } from "./stored-blocks";

/** Values of settings that no longer exist, moved to the closest remaining one. */
export const removedSettings: BlockTransform = ({ type, props }) => {
    const next = { ...props };
    if (type === "recipe-list" && "layout" in next) {
        // "grid" stacked each item with the picture on top.
        if (next.layout === "grid") next.imagePosition = "top";
        delete next.layout;
    } else if (type === "pagination" && next.variant === "load-more") {
        next.variant = "prev-next";
    } else if (type === "comments-section" && "showAvatar" in next) {
        delete next.showAvatar;
    } else {
        return null;
    }
    return { type, props: next };
};
