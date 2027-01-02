import { useEffect, useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SHARED_BLOCKS_QUERY_KEY } from "@/hooks/useSharedBlocks";
import { TEMPLATES_QUERY_KEY } from "@/hooks/useTemplates";
import { PAGES_QUERY_KEYS } from "@/hooks/usePages";
import { sharedBlocksApi } from "@/lib/api";
import type { SharedBlockRecord } from "@/lib/api/types";
import { pagesLabel } from "./sharedBlocks";

interface Props {
  /** The shared block being managed; null keeps the dialog closed. */
  block: SharedBlockRecord | null;
  onClose: () => void;
  onDeleted: (id: string) => void;
}

/** Rename or delete a shared block. */
export const ManageSharedDialog = ({ block, onClose, onDeleted }: Props) => {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => setName(block?.name ?? ""), [block?.id, block?.name]);

  const run = async (action: () => Promise<void>, failed: string) => {
    setBusy(true);
    try {
      await action();
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : failed);
    }
    setBusy(false);
  };

  const rename = () =>
    run(async () => {
      await sharedBlocksApi.rename(block!.id, name.trim());
      await qc.invalidateQueries({ queryKey: SHARED_BLOCKS_QUERY_KEY });
      toast.success("Renamed");
    }, "Could not rename the shared block");

  const remove = () => {
    const used = block!.pages.length;
    const what = used
      ? `It is used on ${pagesLabel(used)}. Each keeps its own copy of it, looking the same, but changing one will no longer change the others.`
      : "No saved page uses it.";
    if (!window.confirm(`Delete the shared block "${block!.name}"? ${what} This cannot be undone.`)) return;
    void run(async () => {
      await sharedBlocksApi.delete(block!.id);
      onDeleted(block!.id);
      await Promise.all(
        [SHARED_BLOCKS_QUERY_KEY, TEMPLATES_QUERY_KEY, PAGES_QUERY_KEYS.all].map((queryKey) =>
          qc.invalidateQueries({ queryKey })
        )
      );
      toast.success("Shared block deleted");
    }, "Could not delete the shared block");
  };

  return (
    <Dialog open={Boolean(block)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto w-[calc(100vw-1rem)] sm:w-full">
        <DialogHeader>
          <DialogTitle>Shared block</DialogTitle>
          <DialogDescription>
            {block && (block.pages.length ? `Used on ${pagesLabel(block.pages.length)}.` : "Not used on a saved page.")}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) void rename();
          }}
        >
          <Label htmlFor="shared-name">Name</Label>
          <div className="flex gap-2">
            <Input
              id="shared-name"
              value={name}
              maxLength={255}
              onChange={(e) => setName(e.target.value)}
              className="h-11 text-base lg:h-10 lg:text-sm"
            />
            <Button type="submit" className="h-11 lg:h-10" disabled={busy || !name.trim() || name.trim() === block?.name}>
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Rename
            </Button>
          </div>
        </form>
        <Button variant="outline" className="h-11 w-full text-destructive" onClick={remove} disabled={busy}>
          <Trash2 className="mr-2 h-4 w-4" /> Delete shared block
        </Button>
      </DialogContent>
    </Dialog>
  );
};
