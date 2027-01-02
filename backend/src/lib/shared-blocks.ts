import type { Component } from "@/types/page";

/**
 * Pure helpers for shared blocks. A page component may carry `sharedId`; its
 * `type`/`props` are then a snapshot of the shared block, refreshed on read
 * (public render) and on save.
 */

export type SharedBlockContent = {
    type: Component["type"];
    props: Record<string, unknown>;
    updatedAt?: Date;
};

const childrenOf = (c: Component): Component[] => {
    if (c.type !== "two-column-layout") return [];
    const p = c.props as { leftContent?: unknown; rightContent?: unknown };
    return [
        ...(Array.isArray(p.leftContent) ? (p.leftContent as Component[]) : []),
        ...(Array.isArray(p.rightContent) ? (p.rightContent as Component[]) : []),
    ];
};

/** Every distinct sharedId in a component tree (including two-column children). */
export const collectSharedIds = (components: Component[] | null | undefined): string[] => {
    const ids = new Set<string>();
    const walk = (list: Component[]) => {
        for (const c of list) {
            if (c && typeof c.sharedId === "string") ids.add(c.sharedId);
            if (c && !c.sharedId) walk(childrenOf(c));
        }
    };
    walk(components ?? []);
    return [...ids];
};

/**
 * Replaces each linked component's type/props with the shared block's current
 * content. A sharedId missing from the map keeps its snapshot untouched.
 */
export const applySharedBlocks = <T extends Component>(
    components: T[],
    shared: ReadonlyMap<string, SharedBlockContent>
): T[] => {
    const apply = (list: Component[]): Component[] =>
        list.map((c) => {
            if (!c) return c;
            const hit = c.sharedId ? shared.get(c.sharedId) : undefined;
            if (hit) return { ...c, type: hit.type, props: hit.props };
            if (c.type === "two-column-layout") {
                const p = c.props as { leftContent?: unknown; rightContent?: unknown };
                return {
                    ...c,
                    props: {
                        ...c.props,
                        leftContent: Array.isArray(p.leftContent) ? apply(p.leftContent as Component[]) : p.leftContent,
                        rightContent: Array.isArray(p.rightContent) ? apply(p.rightContent as Component[]) : p.rightContent,
                    },
                };
            }
            return c;
        });
    return apply(components) as T[];
};

/** Turns every use of one shared block into an ordinary block holding `content`. */
export const detachSharedBlock = <T extends Component>(
    components: T[],
    sharedId: string,
    content: SharedBlockContent
): T[] => {
    const detach = (list: Component[]): Component[] =>
        list.map((c) => {
            if (!c) return c;
            if (c.sharedId === sharedId) {
                const { sharedId: _removed, ...own } = c;
                return { ...own, type: content.type, props: content.props };
            }
            if (c.type !== "two-column-layout") return c;
            const p = c.props as { leftContent?: unknown; rightContent?: unknown };
            return {
                ...c,
                props: {
                    ...c.props,
                    leftContent: Array.isArray(p.leftContent) ? detach(p.leftContent as Component[]) : p.leftContent,
                    rightContent: Array.isArray(p.rightContent) ? detach(p.rightContent as Component[]) : p.rightContent,
                },
            };
        });
    return detach(components) as T[];
};
