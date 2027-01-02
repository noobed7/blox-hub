import { arrayMove } from "@dnd-kit/sortable";
import type { BlogComponent, ComponentType } from "./types";
import { findInTree, mapTree, walkTree } from "./sharedBlocks";

/**
 * Every change to the block tree goes through these, so a block inside a column
 * behaves exactly like one on the page itself.
 */

export type Zone = "leftContent" | "rightContent";

/** A list of blocks: the page itself (`null`) or one column of a two-column layout. */
export type Place = { parentId: string; zone: Zone } | null;

export const ZONE_NAMES: Record<Zone, string> = { leftContent: "main column", rightContent: "sidebar" };

const zones = Object.keys(ZONE_NAMES) as Zone[];

const childrenOf = (block: BlogComponent, zone: Zone) => (block.props[zone] as BlogComponent[]) ?? [];

export const samePlace = (a: Place, b: Place) => a?.parentId === b?.parentId && a?.zone === b?.zone;

/** Columns layouts cannot be put inside a column. */
export const canGoIn = (type: ComponentType | undefined, place: Place) =>
  place === null || type !== "two-column-layout";

export interface Location {
  block: BlogComponent;
  place: Place;
  index: number;
  siblings: BlogComponent[];
}

export const locate = (list: BlogComponent[], id: string, place: Place = null): Location | null => {
  for (const [index, block] of list.entries()) {
    if (block.id === id) return { block, place, index, siblings: list };
    if (block.type !== "two-column-layout") continue;
    for (const zone of zones) {
      const found = locate(childrenOf(block, zone), id, { parentId: block.id, zone });
      if (found) return found;
    }
  }
  return null;
};

const reindex = (list: BlogComponent[]) => list.map((c, i) => (c.order === i ? c : { ...c, order: i }));

/** Replaces the list at `place` with `fn(list)`. */
const updateList = (
  tree: BlogComponent[],
  place: Place,
  fn: (list: BlogComponent[]) => BlogComponent[]
): BlogComponent[] => {
  if (!place) return reindex(fn(tree));
  return mapTree(tree, (c) =>
    c.id === place.parentId
      ? { ...c, props: { ...c.props, [place.zone]: reindex(fn(childrenOf(c, place.zone))) } }
      : c
  );
};

/** `index` past the end (or omitted) appends. */
export const insertBlock = (
  tree: BlogComponent[],
  block: BlogComponent,
  place: Place,
  index = Number.MAX_SAFE_INTEGER
) =>
  updateList(tree, place, (list) => {
    const next = [...list];
    next.splice(Math.max(index, 0), 0, block);
    return next;
  });

export const removeBlock = (tree: BlogComponent[], id: string) => {
  const at = locate(tree, id);
  return at ? updateList(tree, at.place, (list) => list.filter((c) => c.id !== id)) : tree;
};

/** Moves within a list, or to another one. `index` refers to the destination list. */
export const moveBlock = (tree: BlogComponent[], id: string, place: Place, index?: number) => {
  const from = locate(tree, id);
  if (!from || !canGoIn(from.block.type, place) || (place && findInTree([from.block], place.parentId))) return tree;
  if (samePlace(from.place, place)) {
    const to = Math.min(index ?? from.siblings.length - 1, from.siblings.length - 1);
    if (to < 0 || to === from.index) return tree;
    return updateList(tree, place, (list) => arrayMove(list, from.index, to));
  }
  return insertBlock(removeBlock(tree, id), from.block, place, index);
};

/** Where a dragged block lands: `index` among the list without the dragged block. */
export interface DropSpot {
  place: Place;
  index: number;
  /** The block it lands before, else the one it lands after; neither in an empty list. */
  beforeId: string | null;
  afterId: string | null;
}

/**
 * The spot in the list at `place` that the pointer is at: before the first block
 * whose middle is below the pointer, else at the end.
 */
export const dropSpot = (
  tree: BlogComponent[],
  place: Place,
  activeId: string,
  pointerY: number,
  rectOf: (id: string) => { top: number; height: number } | undefined
): DropSpot => {
  const parent = place ? findInTree(tree, place.parentId) : null;
  const list = place ? (parent ? childrenOf(parent, place.zone) : []) : tree;
  const rest = list.filter((c) => c.id !== activeId);
  const found = rest.findIndex((c) => {
    const rect = rectOf(c.id);
    return rect !== undefined && pointerY < rect.top + rect.height / 2;
  });
  const index = found === -1 ? rest.length : found;
  const beforeId = rest[index]?.id ?? null;
  return { place, index, beforeId, afterId: beforeId ? null : (rest[index - 1]?.id ?? null) };
};

/** Where a block can be moved to besides up and down in its own list. */
export const moveTargets = (tree: BlogComponent[], id: string) => {
  const from = locate(tree, id);
  if (!from) return [];
  const out: { label: string; place: Place; index?: number }[] = [];
  if (from.place) {
    // Just below the columns it came out of.
    const parentId = from.place.parentId;
    const top = tree.findIndex((c) => findInTree([c], parentId));
    out.push({ label: "Out of the columns", place: null, index: top + 1 });
  }
  const layouts: BlogComponent[] = [];
  walkTree(tree, (c) => {
    if (c.type === "two-column-layout" && !findInTree([from.block], c.id)) layouts.push(c);
  });
  layouts.forEach((layout, i) => {
    for (const zone of zones) {
      const place = { parentId: layout.id, zone };
      if (!canGoIn(from.block.type, place) || samePlace(from.place, place)) continue;
      out.push({ label: `To the ${ZONE_NAMES[zone]}${layouts.length > 1 ? ` of columns ${i + 1}` : ""}`, place });
    }
  });
  return out;
};

/**
 * Undoes a delete: the block goes back after the block it followed (else where it
 * was), leaving every other change made since then in place.
 */
export const restoreBlock = (tree: BlogComponent[], at: Location): BlogComponent[] => {
  if (findInTree(tree, at.block.id)) return tree;
  const { place } = at;
  // Its column was removed too: put it back on the page.
  const parent = place ? findInTree(tree, place.parentId) : null;
  const target = parent ? place : null;
  const list = parent && place ? childrenOf(parent, place.zone) : tree;
  const previous = at.siblings[at.index - 1];
  const after = previous ? list.findIndex((c) => c.id === previous.id) : -1;
  const index = after !== -1 ? after + 1 : previous ? at.index : 0;
  return insertBlock(tree, at.block, target, index);
};

/** Puts `block` where the block `id` is. */
export const replaceBlock = (tree: BlogComponent[], id: string, block: BlogComponent) =>
  mapTree(tree, (c) => (c.id === id ? { ...block, order: c.order } : c));

/**
 * Copies blocks with ids from `newId`, columns included. A pagination control
 * that pages a list copied with it pages the copy.
 */
export const cloneBlocks = (list: BlogComponent[], newId: (type: ComponentType) => string): BlogComponent[] => {
  const ids = new Map<string, string>();
  const copies: BlogComponent[] = mapTree(JSON.parse(JSON.stringify(list)) as BlogComponent[], (c) => {
    const id = newId(c.type);
    ids.set(c.id, id);
    return { ...c, id };
  });
  return mapTree(copies, (c) => {
    // A shared block has the same settings everywhere.
    if (c.sharedId) return c;
    const binding = c.props.binding as { query?: { target?: string } } | undefined;
    const target = binding?.query?.target && ids.get(binding.query.target);
    if (!target) return c;
    return { ...c, props: { ...c.props, binding: { ...binding, query: { ...binding.query, target } } } };
  });
};
