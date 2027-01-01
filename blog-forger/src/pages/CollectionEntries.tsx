import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  ArrowLeft,
  Plus,
  FileText,
  Trash2,
  Loader2,
  Pencil,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { toast } from "sonner";
import { useCollection } from "@/hooks/useCollections";
import { useDeleteEntry, useEntriesList } from "@/hooks/useEntries";
import { useDomainsList } from "@/hooks/useDomains";
import { ApiError } from "@/lib/api";
import { API_BASE_URL } from "@/lib/api/client";
import type { EntryRecord } from "@/lib/api/types";

const formatDate = (iso: string | null) => {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

const CollectionEntries = () => {
  const { collectionId } = useParams<{ collectionId: string }>();
  const navigate = useNavigate();
  const collectionQuery = useCollection(collectionId);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const { data, isLoading, isFetching, error } = useEntriesList(
    collectionId,
    { page, limit },
    { placeholderData: (prev) => prev }
  );
  const deleteEntry = useDeleteEntry();
  const domainsQuery = useDomainsList();
  const [pendingDelete, setPendingDelete] = useState<EntryRecord | null>(null);

  const collection = collectionQuery.data;
  const entries = data?.entries ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;
  const rangeStart = total === 0 ? 0 : (page - 1) * limit + 1;
  const rangeEnd = Math.min(page * limit, total);

  const handleLimitChange = (value: string) => {
    setLimit(Number(value));
    setPage(1);
  };

  // Keep the current page in range after deletions shrink the result set.
  useEffect(() => {
    if (data && page > data.totalPages && data.totalPages >= 1) {
      setPage(data.totalPages);
    }
  }, [data, page]);

  // Public origin (prefer a verified custom domain) so each entry can be opened
  // on the live site at /{basePath}/{slug}.
  const publicBase = (() => {
    const domains = domainsQuery.data ?? [];
    const pick =
      domains.find((d) => d.isPrimary && d.status === "verified") ??
      domains.find((d) => d.status === "verified") ??
      domains.find((d) => d.isPrimary) ??
      domains[0];
    if (pick) {
      const scheme = pick.domain.startsWith("localhost") ? "http" : "https";
      return `${scheme}://${pick.domain}`;
    }
    return API_BASE_URL;
  })();

  const viewEntry = (entry: EntryRecord) => {
    if (!collection) return;
    window.open(
      `${publicBase}/${collection.basePath}/${entry.slug}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const handleDeleteConfirmed = async () => {
    if (!pendingDelete) return;
    try {
      await deleteEntry.mutateAsync(pendingDelete.id);
      toast.success("Entry deleted");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to delete entry");
    } finally {
      setPendingDelete(null);
    }
  };

  return (
    <AdminLayout
      title={collection ? collection.namePlural : "Entries"}
      subtitle={collection ? `Manage ${collection.namePlural.toLowerCase()}` : undefined}
    >
      <div className="space-y-6">
        <Button variant="ghost" size="sm" onClick={() => navigate("/collections")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to collections
        </Button>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle>All entries</CardTitle>
            <Button
              onClick={() => navigate(`/collections/${collectionId}/entries/new`)}
              disabled={!collectionId}
            >
              <Plus className="mr-2 h-4 w-4" />
              New entry
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {isLoading ? (
              <div className="flex items-center justify-center py-10 text-muted-foreground">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading…
              </div>
            ) : error ? (
              <p className="py-6 text-center text-sm text-destructive">
                {error instanceof Error ? error.message : "Failed to load entries"}
              </p>
            ) : entries.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                <FileText className="h-10 w-10 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">No entries yet.</p>
                <Button onClick={() => navigate(`/collections/${collectionId}/entries/new`)}>
                  <Plus className="mr-2 h-4 w-4" />
                  New entry
                </Button>
              </div>
            ) : (
              entries.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between rounded-lg border p-4 transition-colors hover:bg-accent/50"
                >
                  <div className="flex items-center gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary">
                      <FileText className="h-5 w-5 text-secondary-foreground" />
                    </div>
                    <div>
                      <p className="font-medium">{entry.title}</p>
                      <p className="text-sm text-muted-foreground">
                        <span className="font-mono">
                          /{collection?.basePath ?? "…"}/{entry.slug}
                        </span>{" "}
                        • Updated {formatDate(entry.editedOn ?? entry.createdOn)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant={entry.status === "published" ? "default" : "secondary"}>
                      {entry.status}
                    </Badge>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={entry.status !== "published" || !collection}
                      title={
                        entry.status !== "published"
                          ? "Publish this entry to open it on the live site"
                          : "Open this entry on the live site"
                      }
                      onClick={() => viewEntry(entry)}
                    >
                      <ExternalLink className="mr-2 h-4 w-4" />
                      View
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        navigate(`/collections/${collectionId}/entries/${entry.id}`)
                      }
                    >
                      <Pencil className="mr-2 h-4 w-4" />
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive"
                      aria-label={`Delete ${entry.title}`}
                      onClick={() => setPendingDelete(entry)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))
            )}

            {!isLoading && !error && total > 0 && (
              <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <span className="whitespace-nowrap">Rows per page</span>
                  <Select value={String(limit)} onValueChange={handleLimitChange}>
                    <SelectTrigger className="h-8 w-[76px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[10, 20, 50, 100].map((n) => (
                        <SelectItem key={n} value={String(n)}>
                          {n}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center gap-3 sm:gap-4">
                  <span className="whitespace-nowrap text-sm text-muted-foreground">
                    {rangeStart}–{rangeEnd} of {total}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8"
                      disabled={page <= 1 || isFetching}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      aria-label="Previous page"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span className="whitespace-nowrap px-2 text-sm">
                      Page {page} of {totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8"
                      disabled={page >= totalPages || isFetching}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      aria-label="Next page"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={!!pendingDelete} onOpenChange={(o) => !o && setPendingDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete entry?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This permanently deletes &quot;{pendingDelete?.title}&quot;.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteConfirmed}
              disabled={deleteEntry.isPending}
            >
              {deleteEntry.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
};

export default CollectionEntries;
