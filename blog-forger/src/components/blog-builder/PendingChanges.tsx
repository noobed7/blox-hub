import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { SharedBlockRecord } from "@/lib/api/types";
import { pagesLabel } from "./sharedBlocks";

/** Blog-wide things that publishing this page also changes. */
export type PendingItems = {
  /** Set when style changes for the whole blog are waiting. */
  design: { publishedPages: number } | null;
  /** Shared blocks with waiting changes, each with the other pages that use it. */
  blocks: { id: string; name: string; pages: SharedBlockRecord["pages"] }[];
};

const designLine = (n: number) =>
  `Style changes for the whole blog: every page${n ? `, including ${pagesLabel(n)} already live` : ""}.`;

/** Shown in the builder while something is saved (or edited) but not live. */
export const PendingBanner = ({ items, onDiscard, discardDisabled }: {
  items: PendingItems;
  onDiscard: () => void;
  discardDisabled: boolean;
}) => {
  if (!items.design && !items.blocks.length) return null;
  return (
    <div role="status" className="mb-3 rounded-lg border-2 border-amber-500 bg-amber-50 px-4 py-2.5 text-sm text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">
      <p className="font-semibold">Not live yet. Publishing this page also applies:</p>
      <ul className="my-1 list-disc pl-5">
        {items.design && <li>{designLine(items.design.publishedPages)}</li>}
        {items.blocks.map((b) => (
          <li key={b.id}>
            Shared block "{b.name}"{b.pages.length ? `, also on ${b.pages.length} other ${b.pages.length === 1 ? "page" : "pages"}` : ""}.
          </li>
        ))}
      </ul>
      <Button variant="outline" size="sm" className="h-11 bg-background text-foreground lg:h-8" onClick={onDiscard} disabled={discardDisabled}>
        Discard these changes
      </Button>
      {discardDisabled && <p className="mt-1 text-xs">Save your draft first to be able to discard.</p>}
    </div>
  );
};

/** The detail shown before publishing changes that reach beyond this page. */
export const PendingList = ({ items }: { items: PendingItems }) => (
  <div className="space-y-4">
    {items.design && <p className="text-sm font-semibold">{designLine(items.design.publishedPages)}</p>}
    {items.blocks.map((b) => (
      <div key={b.id} className="space-y-1.5">
        <p className="text-sm font-semibold">
          {b.name} <span className="font-normal text-muted-foreground">- also used on {pagesLabel(b.pages.length)}</span>
        </p>
        <ul className="space-y-1">
          {b.pages.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm">
              <span className="truncate">{p.title}</span>
              <Badge variant={p.published ? "default" : "outline"} className="shrink-0 font-normal">
                {p.published ? "Live now" : "Draft, not published"}
              </Badge>
            </li>
          ))}
        </ul>
      </div>
    ))}
  </div>
);
