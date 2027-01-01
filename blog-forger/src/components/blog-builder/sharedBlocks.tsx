import { createContext, useContext } from "react";
import { Link2 } from "lucide-react";
import type { BlogComponent } from "./types";
import type { SharedBlockRecord } from "@/lib/api/types";

/** Colour used for everything "shared", so it is recognisable at a glance. */
export const SHARED_RING = "border-violet-500";

// ----- tree helpers ---------------------------------------------------------------

const zones = ["leftContent", "rightContent"] as const;

/** Applies `fn` to every component (including blocks inside column layouts). */
export const mapTree = (
  list: BlogComponent[],
  fn: (c: BlogComponent) => BlogComponent
): BlogComponent[] =>
  list.map((c) => {
    const next = fn(c);
    if (next.type !== "two-column-layout") return next;
    const props = { ...next.props };
    for (const z of zones) {
      if (Array.isArray(props[z])) props[z] = mapTree(props[z] as BlogComponent[], fn);
    }
    return { ...next, props };
  });

export const walkTree = (list: BlogComponent[], fn: (c: BlogComponent) => void) => {
  for (const c of list) {
    fn(c);
    if (c.type === "two-column-layout") {
      for (const z of zones) walkTree((c.props[z] as BlogComponent[]) ?? [], fn);
    }
  }
};

export const findInTree = (list: BlogComponent[], id: string): BlogComponent | null => {
  let found: BlogComponent | null = null;
  walkTree(list, (c) => {
    if (!found && c.id === id) found = c;
  });
  return found;
};

/** First instance of each shared block on the page, by sharedId. */
export const sharedInstances = (list: BlogComponent[]): Map<string, BlogComponent> => {
  const out = new Map<string, BlogComponent>();
  walkTree(list, (c) => {
    if (c.sharedId && !out.has(c.sharedId)) out.set(c.sharedId, c);
  });
  return out;
};

export const stripShared = (c: BlogComponent): BlogComponent => {
  if (!c.sharedId) return c;
  const { sharedId: _unused, ...rest } = c;
  void _unused;
  return rest;
};

/** JSON with sorted keys, so "did the props change" ignores key order. */
export const stableStringify = (value: unknown): string =>
  JSON.stringify(value, (_k, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)))
      : v
  );

// ----- canvas context ---------------------------------------------------------------

export type SharedInfo = { name: string; pageCount: number };

/** Provided by the builder canvas only; previews elsewhere show no shared badge. */
export const SharedInfoContext = createContext<((sharedId: string) => SharedInfo | undefined) | null>(null);

export const useSharedInfo = (sharedId?: string): SharedInfo | undefined => {
  const lookup = useContext(SharedInfoContext);
  return sharedId && lookup ? (lookup(sharedId) ?? { name: "Shared block", pageCount: 1 }) : undefined;
};

export const pagesLabel = (n: number) => `${n} ${n === 1 ? "page" : "pages"}`;

/** "Shared - on N pages": the strip shown above every linked block on the canvas. */
export const SharedBadge = ({ info }: { info: SharedInfo }) => (
  <div className="flex items-center gap-1.5 rounded-t-md bg-violet-600 px-2 py-1.5 text-xs font-medium text-white">
    <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
    <span className="truncate">
      Shared - on {pagesLabel(info.pageCount)}
      <span className="font-normal opacity-90"> · {info.name}</span>
    </span>
  </div>
);

/** Number of pages a block is on, counting the page being edited even if not saved yet. */
export const pageCountFor = (
  block: SharedBlockRecord | undefined,
  currentPageId: string | null,
  currentSlug: string | undefined
): number => {
  const others = (block?.pages ?? []).filter(
    (p) => p.id !== currentPageId && p.slug !== currentSlug
  ).length;
  return others + 1;
};
