import { useState } from "react";
import { ArrowLeft, ChevronRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { usePagesList } from "@/hooks/usePages";
import type { PageRecord } from "@/lib/api/types";
import { ComponentPreview } from "./ComponentPreview";
import { getComponentMeta } from "./ComponentPalette";
import type { BlogComponent } from "./types";

interface CopyBlocksDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Page being edited; it is left out of the list. */
  currentPageId: string | null;
  /** Blocks already on the page, used to offer "replace". */
  components: BlogComponent[];
  onCopy: (block: BlogComponent, replace: boolean) => void;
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

  // Every page has a draft row, which holds its latest design.
  const pages = (pagesQuery.data?.pages ?? []).filter(
    (p) => p.status === "draft" && p.id !== currentPageId && p.content?.length,
  );

  const close = (next: boolean) => {
    if (!next) setSource(null);
    onOpenChange(next);
  };

  const copy = (block: BlogComponent, replace: boolean) => {
    onCopy(block, replace);
    close(false);
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-w-2xl max-h-[90dvh] overflow-y-auto w-[calc(100vw-1rem)] p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>
            {source ? source.title : "Copy a block from another page"}
          </DialogTitle>
        </DialogHeader>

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
            {[...(source.content ?? [])]
              .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
              .map((block) => {
                const label = getComponentMeta(block.type)?.label ?? block.type;
                const canReplace =
                  SINGLE_BLOCKS.has(block.type) &&
                  components.some((c) => c.type === block.type);
                return (
                  <div key={block.id} className="rounded-lg border overflow-hidden">
                    <p className="px-3 py-2 text-sm font-medium bg-muted/50">{label}</p>
                    {/* Looks like the original; taps go to the buttons below. */}
                    <div className="max-h-40 overflow-hidden pointer-events-none" aria-hidden>
                      <ComponentPreview component={block} isSelected={false} />
                    </div>
                    <div className="flex gap-2 border-t p-2">
                      {canReplace && (
                        <Button className="h-11 flex-1" onClick={() => copy(block, true)}>
                          Replace my {label.toLowerCase()}
                        </Button>
                      )}
                      <Button
                        variant={canReplace ? "outline" : "default"}
                        className="h-11 flex-1"
                        onClick={() => copy(block, false)}
                      >
                        {canReplace ? "Add another" : "Add to my page"}
                      </Button>
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
