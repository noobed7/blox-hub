import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Plus,
  FileText,
  Settings as SettingsIcon,
  Trash2,
  Loader2,
  ExternalLink,
  LayoutTemplate,
} from "lucide-react";
import { toast } from "sonner";
import { useDeletePage, usePagesList } from "@/hooks/usePages";
import { useSiteUrl } from "@/hooks/useSiteUrl";
import { useCollectionsList } from "@/hooks/useCollections";
import { useEntriesList } from "@/hooks/useEntries";
import { ApiError } from "@/lib/api";

const formatDate = (value: string | null) =>
  value ? new Date(value).toLocaleDateString() : "—";

interface TemplateInfo {
  role: "single" | "archive";
  name: string;
  namePlural: string;
  basePath: string;
  collectionId: string;
}

/**
 * "View" for a template page. Archive templates open the collection base path;
 * single templates have no standalone URL, so we open a real published entry
 * (e.g. /recipes/bira) instead of the archive.
 */
const TemplateViewButton = ({
  tpl,
  publicBase,
}: {
  tpl: TemplateInfo;
  publicBase: string;
}) => {
  const isSingle = tpl.role === "single";
  const entriesQuery = useEntriesList(
    isSingle ? tpl.collectionId : undefined,
    { limit: 100 }
  );

  const sampleSlug = useMemo(() => {
    const list = entriesQuery.data?.entries ?? [];
    return (list.find((e) => e.status === "published") ?? list[0])?.slug ?? null;
  }, [entriesQuery.data]);

  const href = isSingle
    ? sampleSlug
      ? `${publicBase}/${tpl.basePath}/${sampleSlug}`
      : null
    : `${publicBase}/${tpl.basePath}`;

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={!href}
      className="min-h-11"
      title={
        isSingle
          ? href
            ? "Open a sample entry rendered with this template"
            : "Add a published entry to preview this single template"
          : "Open the live archive in a new tab"
      }
      onClick={() =>
        href && window.open(href, "_blank", "noopener,noreferrer")
      }
    >
      <ExternalLink className="mr-2 h-4 w-4" />
      View
    </Button>
  );
};

interface PageGroup {
  slug: string;
  title: string;
  draft?: PageRow;
  published?: PageRow;
  /** Record opened by Edit (the draft if present). */
  editId: string;
  ids: string[];
  editedOn: string | null;
  hasUnpublishedChanges: boolean;
}

type PageRow = {
  id: string;
  slug: string;
  title: string;
  status: string;
  editedOn?: string | null;
  createdOn?: string | null;
};

const ts = (p?: PageRow) => {
  const v = p?.editedOn ?? p?.createdOn;
  return v ? new Date(v).getTime() : 0;
};

const groupPages = (pages: PageRow[]): PageGroup[] => {
  const bySlug = new Map<string, PageGroup>();
  for (const p of pages) {
    let g = bySlug.get(p.slug);
    if (!g) {
      g = {
        slug: p.slug,
        title: p.title,
        editId: p.id,
        ids: [],
        editedOn: null,
        hasUnpublishedChanges: false,
      };
      bySlug.set(p.slug, g);
    }
    g.ids.push(p.id);
    if (p.status === "published") g.published = p;
    else g.draft = p;
  }
  for (const g of bySlug.values()) {
    const main = g.draft ?? g.published!;
    g.editId = main.id;
    g.title = main.title;
    g.editedOn = (main.editedOn ?? main.createdOn) ?? null;
    g.hasUnpublishedChanges =
      !!g.draft && !!g.published && ts(g.draft) > ts(g.published);
  }
  return Array.from(bySlug.values());
};

const Pages = () => {
  const navigate = useNavigate();
  const { data, isLoading, error } = usePagesList({ page: 1, limit: 100 });
  const deletePage = useDeletePage();
  const collectionsQuery = useCollectionsList();
  const [pendingDelete, setPendingDelete] = useState<{ id: string; title: string } | null>(null);

  const pages = useMemo(
    () => groupPages((data?.pages ?? []) as PageRow[]),
    [data]
  );

  // Map a page id to the collection template slot it fills (if any), so we can
  // badge template pages and point their "View" at the dynamic base path.
  const templateByPageId = useMemo(() => {
    const map = new Map<string, TemplateInfo>();
    for (const c of collectionsQuery.data ?? []) {
      if (c.archiveTemplatePageId) {
        map.set(c.archiveTemplatePageId, {
          role: "archive",
          name: c.name,
          namePlural: c.namePlural,
          basePath: c.basePath,
          collectionId: c.id,
        });
      }
      if (c.singleTemplatePageId) {
        map.set(c.singleTemplatePageId, {
          role: "single",
          name: c.name,
          namePlural: c.namePlural,
          basePath: c.basePath,
          collectionId: c.id,
        });
      }
    }
    return map;
  }, [collectionsQuery.data]);

  const { siteUrl: publicBase } = useSiteUrl();

  const handleEdit = (id: string) => navigate(`/blog-builder?id=${id}`);
  const handleNew = () => navigate("/blog-builder");
  const handleViewPublic = (slug: string) =>
    window.open(`${publicBase}/${slug}`, "_blank", "noopener,noreferrer");

  const handleDeleteConfirmed = async () => {
    if (!pendingDelete) return;
    try {
      await deletePage.mutateAsync(pendingDelete.id);
      toast.success(`Deleted "${pendingDelete.title}"`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete page");
    } finally {
      setPendingDelete(null);
    }
  };

  const errorMessage =
    error instanceof ApiError
      ? error.status === 401
        ? "Sign in to load your pages."
        : error.message
      : error instanceof Error
        ? error.message
        : null;

  return (
    <AdminLayout title="Pages" subtitle="Create and manage your site pages">
      <div className="space-y-6">
        <div>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 p-4 sm:p-6">
                <CardTitle>All Pages</CardTitle>
                <Button onClick={handleNew}>
                  <Plus className="mr-2 h-4 w-4" />
                  New Page
                </Button>
              </CardHeader>
              <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
                {isLoading ? (
                  <div className="space-y-3">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <Skeleton key={i} className="h-16 w-full rounded-lg" />
                    ))}
                  </div>
                ) : errorMessage ? (
                  <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
                    {errorMessage}
                  </div>
                ) : pages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <FileText className="mb-3 h-10 w-10 text-muted-foreground" />
                    <p className="font-medium">No pages yet</p>
                    <p className="mb-4 text-sm text-muted-foreground">
                      Build your first page in the Blog Builder.
                    </p>
                    <Button onClick={handleNew}>
                      <Plus className="mr-2 h-4 w-4" />
                      Create page
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {pages.map((page) => {
                      const tpl = page.ids
                        .map((id) => templateByPageId.get(id))
                        .find(Boolean);
                      return (
                      <div
                        key={page.slug}
                        className="flex flex-col gap-3 rounded-lg border p-3 sm:p-4 transition-colors hover:bg-accent/50 md:flex-row md:items-center md:justify-between"
                      >
                        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary">
                            {tpl ? (
                              <LayoutTemplate className="h-5 w-5 text-secondary-foreground" />
                            ) : (
                              <FileText className="h-5 w-5 text-secondary-foreground" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-medium break-words">{page.title}</p>
                              {tpl && (
                                <Badge variant="outline" className="text-[10px] font-normal">
                                  {tpl.role === "archive"
                                    ? `Lists all ${tpl.namePlural.toLowerCase()}`
                                    : `Shows one ${tpl.name.toLowerCase()}`}
                                </Badge>
                              )}
                            </div>
                            <p className="text-sm text-muted-foreground break-words">
                              {tpl ? (
                                <>
                                  <span className="font-mono">
                                    /{tpl.basePath}
                                    {tpl.role === "single" ? "/:slug" : ""}
                                  </span>{" "}
                                  •{" "}
                                </>
                              ) : (
                                <>/{page.slug} • </>
                              )}
                              Last edited {formatDate(page.editedOn)}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                          <Badge variant={page.published ? "default" : "secondary"}>
                            {!page.published
                              ? "Draft"
                              : page.hasUnpublishedChanges
                                ? "Published · unpublished changes"
                                : "Published"}
                          </Badge>
                          {tpl ? (
                            <TemplateViewButton tpl={tpl} publicBase={publicBase} />
                          ) : (
                            page.published && (
                              <Button
                                variant="outline"
                                size="sm"
                                className="min-h-11"
                                onClick={() => handleViewPublic(page.slug)}
                                title="Open the public page in a new tab"
                              >
                                <ExternalLink className="mr-2 h-4 w-4" />
                                View
                              </Button>
                            )
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            className="min-h-11 min-w-11"
                            onClick={() => handleEdit(page.editId)}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-11 w-11 text-destructive"
                            aria-label={`Delete ${page.title}`}
                            onClick={() =>
                              setPendingDelete({ id: page.editId, title: page.title })
                            }
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
        </div>
      </div>

      <AlertDialog
        open={!!pendingDelete}
        onOpenChange={(open) => !open && setPendingDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this page?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes “{pendingDelete?.title}” (both the draft
              and any published version). This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletePage.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDeleteConfirmed();
              }}
              disabled={deletePage.isPending}
            >
              {deletePage.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
};

export default Pages;
