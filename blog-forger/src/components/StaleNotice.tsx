import { Button } from "@/components/ui/button";

/** Shown when the server copy changed while the form has unsaved edits. */
export const StaleNotice = ({ onDiscard }: { onDiscard: () => void }) => (
  <div
    role="alert"
    className="flex flex-col gap-2 rounded-lg border border-amber-500/50 bg-amber-50 p-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between"
  >
    <p>
      This was changed somewhere else since you opened it. Saving will replace those changes with
      yours.
    </p>
    <Button variant="outline" className="min-h-11 shrink-0" onClick={onDiscard}>
      Discard mine and load the latest
    </Button>
  </div>
);
