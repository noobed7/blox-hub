import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useCollection } from "@/hooks/useCollections";
import { useDeleteEntry, useEntriesList } from "@/hooks/useEntries";
import { useCategoriesList } from "@/hooks/useCategories";
import { categoryOptionLabel, nestCategories } from "@/lib/categories";
import { useSiteUrl } from "@/hooks/useSiteUrl";
import { ApiError } from "@/lib/api";
import type { EntryRecord, EntryStatus, ListEntriesParams } from "@/lib/api/types";

const formatDate = (iso: string | null) => {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

const SORT_OPTIONS: Record<
  string,
  { label: string; orderBy: NonNullable<ListEntriesParams["orderBy"]>; order: "asc" | "desc" }
> = {
  newest: { label: "Newest first", orderBy: "createdOn", order: "desc" },
  oldest: { label: "Oldest first", orderBy: "createdOn", order: "asc" },
  titleAsc: { label: "Title A–Z", orderBy: "title", order: "asc" },
  titleDesc: { label: "Title Z–A", orderBy: "title", order: "desc" },
};

const ALL = "all";

const CollectionEntries = () => {
  const { collectionId } = useParams<{ collectionId: string }>();
  const navigate = useNavigate();
  const collectionQuery = useCollection(collectionId);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<EntryStatus | typeof ALL>(ALL);
  const [categoryFilter, setCategoryFilter] = useState<string>(ALL);
  const [sortKey, setSortKey] = useState<keyof typeof SORT_OPTIONS>("newest");
  const categoriesQuery = useCategoriesList(collectionId);
  const sort = SORT_OPTIONS[sortKey];
  const filtersActive = search !== "" || statusFilter !== ALL || categoryFilter !== ALL;

  // Debounce typing, and go back to page 1 whenever the search changes.
  useEffect(() => {
    const t = setTimeout(() => {
      const next = searchInput.trim();
      if (next !== search) {
        setSearch(next);
        setPage(1);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput, search]);

  const { data, isLoading, isFetching, error } = useEntriesList(
    collectionId,
    {
      page,
      limit,
      q: search || undefined,
      status: statusFilter === ALL ? undefined : statusFilter,
      categoryId: categoryFilter === ALL ? undefined : categoryFilter,
      orderBy: sort.orderBy,
      order: sort.order,
    },
    { placeholderData: (prev) => prev }
  );
  const deleteEntry = useDeleteEntry();
  const [pendingDelete, setPendingDelete] = useState<EntryRecord | null>(null);

  const collection = collectionQuery.data;
  const entries = data?.entries ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;
  const rangeStart = total === 0 ? 0 : (page - 1) * limit + 1;
  const rangeEnd = Math.min(page * limit, total);

  const clearFilters = () => {
    setSearchInput("");
    setSearch("");
    setStatusFilter(ALL);
    setCategoryFilter(ALL);
    setPage(1);
  };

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

  const { siteUrl: publicBase } = useSiteUrl();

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
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 p-4 sm:p-6">
            <CardTitle>All entries</CardTitle>
            <Button
              onClick={() => navigate(`/collections/${collectionId}/entries/new`)}
              disabled={!collectionId}
            >
              <Plus className="mr-2 h-4 w-4" />
              New entry
            </Button>
          </CardHeader>
          <CardContent className="space-y-3 p-4 pt-0 sm:p-6 sm:pt-0">
            <div className="space-y-3">
              <Tabs
                value={statusFilter}
                onValueChange={(v) => {
                  setStatusFilter(v as EntryStatus | typeof ALL);
                  setPage(1);
                }}
              >
                <TabsList className="grid w-full grid-cols-3 h-12 [&>button]:h-full sm:inline-flex sm:w-auto sm:h-10">
                  <TabsTrigger value={ALL}>All</TabsTrigger>
                  <TabsTrigger value="published">Published</TabsTrigger>
                  <TabsTrigger value="draft">Drafts</TabsTrigger>
                </TabsList>
              </Tabs>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="search"
                    enterKeyHint="search"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Search by title…"
                    className="pl-9"
                    aria-label="Search entries by title"
                  />
                </div>
                {collection?.hasCategories && (
                  <Select
                    value={categoryFilter}
                    onValueChange={(v) => {
                      setCategoryFilter(v);
                      setPage(1);
                    }}
                  >
                    <SelectTrigger className="sm:w-[200px]" aria-label="Filter by category">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL}>All categories</SelectItem>
                      {nestCategories(categoriesQuery.data ?? []).map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {categoryOptionLabel(c)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                <Select
                  value={sortKey}
                  onValueChange={(v) => {
                    setSortKey(v as keyof typeof SORT_OPTIONS);
                    setPage(1);
                  }}
                >
                  <SelectTrigger className="sm:w-[170px]" aria-label="Sort entries">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(SORT_OPTIONS).map(([key, o]) => (
                      <SelectItem key={key} value={key}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {filtersActive && (
                  <Button variant="ghost" onClick={clearFilters}>
                    <X className="mr-2 h-4 w-4" />
                    Clear
                  </Button>
                )}
              </div>
            </div>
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
                <p className="text-sm text-muted-foreground">
                  {filtersActive ? "No entries match your filters." : "No entries yet."}
                </p>
                {filtersActive ? (
                  <Button variant="outline" onClick={clearFilters}>
                    Clear filters
                  </Button>
                ) : (
                  <Button onClick={() => navigate(`/collections/${collectionId}/entries/new`)}>
                    <Plus className="mr-2 h-4 w-4" />
                    New entry
                  </Button>
                )}
              </div>
            ) : (
              entries.map((entry) => (
                <div
                  key={entry.id}
                  className="flex flex-col gap-3 rounded-lg border p-3 sm:p-4 transition-colors hover:bg-accent/50 md:flex-row md:items-center md:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary">
                      <FileText className="h-5 w-5 text-secondary-foreground" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium break-words">{entry.title}</p>
                      <p className="text-sm text-muted-foreground break-words">
                        <span className="font-mono">
                          /{collection?.basePath ?? "…"}/{entry.slug}
                        </span>{" "}
                        • Updated {formatDate(entry.editedOn ?? entry.createdOn)}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3">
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
                    <SelectTrigger className="h-10 w-[84px] md:h-8 md:w-[76px]">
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
                      className="h-11 w-11 md:h-8 md:w-8"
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
                      className="h-11 w-11 md:h-8 md:w-8"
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
          <DialogFooter className="gap-2 sm:gap-0">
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
