import { useState } from "react";
import { ArrowLeft, ChevronRight, Link2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { usePagesList } from "@/hooks/usePages";
import { useSharedBlocks } from "@/hooks/useSharedBlocks";
import type { PageRecord } from "@/lib/api/types";
import { ComponentPreview } from "./ComponentPreview";
import { getComponentMeta } from "./ComponentPalette";
import type { BlogComponent } from "./types";
import { findInTree, pagesLabel, walkTree } from "./sharedBlocks";

interface CopyBlocksDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Page being edited; it is left out of the list. */
  currentPageId: string | null;
  /** Blocks already on the page, used to offer "replace". */
  components: BlogComponent[];
  /**
   * `linked`: keep the block linked to its shared block (edits reach every page
   * that uses it). Only meaningful for shared blocks.
   */
  onCopy: (block: BlogComponent, opts: { replace: boolean; linked: boolean }) => void;
}

/** Block types a page normally has only one of. */
const SINGLE_BLOCKS = new Set(["header", "footer", "announcement-bar"]);

export const CopyBlocksDialog = ({
  open,
  onOpenChange,
  currentPageId,
  components,
  onCopy,
}: CopyBlocksDialogProps) => {
  const [source, setSource] = useState<PageRecord | null>(null);
  const pagesQuery = usePagesList({ limit: 100 }, { enabled: open });
  const sharedQuery = useSharedBlocks({ enabled: open });
  const sharedBlocks = sharedQuery.data ?? [];
  const sharedName = (id?: string) => sharedBlocks.find((b) => b.id === id)?.name;

  // Every page has a draft row, which holds its latest design.
  const pages = (pagesQuery.data?.pages ?? []).filter(
    (p) => p.status === "draft" && p.id !== currentPageId && p.content?.length,
  );

  const typesOnPage = new Set<string>();
  walkTree(components, (c) => typesOnPage.add(c.type));

  // Every block of the chosen page, those inside columns listed after their layout.
  const sourceBlocks: { block: BlogComponent; inColumns: boolean }[] = [];
  const top = [...(source?.content ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  walkTree(top, (block) =>
    sourceBlocks.push({ block, inColumns: !top.some((c) => c.id === block.id) && Boolean(findInTree(top, block.id)) }),
  );

  const close = (next: boolean) => {
    if (!next) setSource(null);
    onOpenChange(next);
  };

  const copy = (block: BlogComponent, replace: boolean, linked = false) => {
    onCopy(block, { replace, linked });
    close(false);
  };

  /** Buttons for one block. Shared blocks are added linked by default, with an independent option. */
  const actions = (block: BlogComponent, label: string) => {
    const canReplace =
      SINGLE_BLOCKS.has(block.type) && typesOnPage.has(block.type);
    const isShared = Boolean(block.sharedId);
    const lower = label.toLowerCase();
    return (
      <div className="flex flex-col gap-2 border-t p-2 sm:flex-row sm:flex-wrap">
        {canReplace && (
          <Button className="h-11 flex-1" onClick={() => copy(block, true, isShared)}>
            {isShared ? `Replace my ${lower} (linked)` : `Replace my ${lower}`}
          </Button>
        )}
        <Button
          variant={canReplace ? "outline" : "default"}
          className="h-11 flex-1"
          onClick={() => copy(block, false, isShared)}
        >
          {isShared
            ? canReplace ? "Add another (linked)" : "Add to my page (linked)"
            : canReplace ? "Add another" : "Add to my page"}
        </Button>
        {isShared && (
          <Button variant="outline" className="h-11 flex-1" onClick={() => copy(block, false, false)}>
            Add as independent copy
          </Button>
        )}
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-w-2xl max-h-[90dvh] overflow-y-auto w-[calc(100vw-1rem)] p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>
            {source ? source.title : "Copy a block from another page"}
          </DialogTitle>
        </DialogHeader>

        {!source && sharedBlocks.length > 0 && (
          <div className="space-y-3">
            <div className="rounded-lg border-2 border-violet-500 bg-violet-50 p-3 text-sm text-violet-950 dark:bg-violet-950/30 dark:text-violet-100">
              <p className="flex items-center gap-2 font-semibold">
                <Link2 className="h-4 w-4" /> Shared blocks
              </p>
              <p>
                These are added linked: editing one later changes it on every page that uses it.
                Choose "independent copy" to get your own separate version instead.
              </p>
            </div>
            {sharedBlocks.map((b) => {
              const label = getComponentMeta(b.type)?.label ?? b.type;
              const block: BlogComponent = {
                id: `shared-${b.id}`,
                type: b.type,
                props: b.props,
                order: 0,
                sharedId: b.id,
              };
              return (
                <div key={b.id} className="rounded-lg border-2 border-violet-500 overflow-hidden">
                  <p className="flex items-center gap-2 bg-violet-600 px-3 py-2 text-sm font-medium text-white">
                    <Link2 className="h-4 w-4 shrink-0" />
                    <span className="truncate">
                      {b.name} <span className="font-normal opacity-90">· {label} · on {pagesLabel(b.pages.length)}</span>
                    </span>
                  </p>
                  <div className="max-h-40 overflow-hidden pointer-events-none" aria-hidden>
                    <ComponentPreview component={block} isSelected={false} />
                  </div>
                  {actions(block, label)}
                </div>
              );
            })}
            <p className="pt-1 text-sm font-medium">Or copy from a page</p>
          </div>
        )}

        {!source ? (
          pagesQuery.isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : pagesQuery.isError ? (
            <p className="text-sm text-destructive py-4">Could not load your pages.</p>
          ) : pages.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">
              No other pages with blocks yet.
            </p>
          ) : (
            <ul className="space-y-2">
              {pages.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => setSource(p)}
                    className="flex min-h-14 w-full items-center gap-3 rounded-lg border p-3 text-left hover:bg-muted"
                  >
                    <span className="flex-1 min-w-0">
                      <span className="block truncate font-medium">{p.title}</span>
                      <span className="block text-xs text-muted-foreground">
                        {p.content!.length} blocks
                      </span>
                    </span>
                    <ChevronRight className="h-5 w-5 text-muted-foreground" />
                  </button>
                </li>
              ))}
            </ul>
          )
        ) : (
          <div className="space-y-3">
            <Button variant="ghost" size="sm" className="h-11" onClick={() => setSource(null)}>
              <ArrowLeft className="mr-2 h-4 w-4" /> All pages
            </Button>
            {sourceBlocks.map(({ block, inColumns }) => {
                const label = getComponentMeta(block.type)?.label ?? block.type;
                return (
                  <div key={block.id} className={`rounded-lg border overflow-hidden ${block.sharedId ? "border-2 border-violet-500" : ""}`}>
                    <p className={`px-3 py-2 text-sm font-medium ${block.sharedId ? "flex items-center gap-2 bg-violet-600 text-white" : "bg-muted/50"}`}>
                      {block.sharedId && <Link2 className="h-4 w-4 shrink-0" />}
                      {block.sharedId ? `Shared block${sharedName(block.sharedId) ? `: ${sharedName(block.sharedId)}` : ""} · ${label}` : label}
                      {inColumns && " (inside columns)"}
                    </p>
                    {/* Looks like the original; taps go to the buttons below. */}
                    <div className="max-h-40 overflow-hidden pointer-events-none" aria-hidden>
                      <ComponentPreview component={block} isSelected={false} />
                    </div>
                    {actions(block, label)}
                  </div>
                );
              })}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
