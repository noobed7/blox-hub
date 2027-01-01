import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  MapPin,
  Calendar,
  Settings as SettingsIcon,
  Trash2,
  Loader2,
  ExternalLink,
  LayoutTemplate,
} from "lucide-react";
import { toast } from "sonner";
import { useDeletePage, usePagesList } from "@/hooks/usePages";
import { useDomainsList } from "@/hooks/useDomains";
import { useCollectionsList } from "@/hooks/useCollections";
import { useEntriesList } from "@/hooks/useEntries";
import { ApiError } from "@/lib/api";
import { API_BASE_URL } from "@/lib/api/client";

const pageTypes = [
  {
    id: "contacts",
    icon: MapPin,
    title: "Contact Page",
    description: "Offices, stores, and contact information with Google Maps integration",
    fields: ["Company Name", "Address", "Phone", "Email", "Map Coordinates", "Business Hours"],
    status: "configured",
  },
  {
    id: "events",
    icon: Calendar,
    title: "Events Page",
    description: "Upcoming events with search and list functionality",
    fields: ["Event Title", "Date & Time", "Location", "Description", "Registration Link", "Capacity"],
    status: "configured",
  },
  {
    id: "blogs",
    icon: FileText,
    title: "Blog Index",
    description: "Main blog listing page with categories and filters",
    fields: ["Posts Per Page", "Featured Posts", "Category Filters", "Archive Layout"],
    status: "pending",
  },
  {
    id: "custom",
    icon: SettingsIcon,
    title: "Custom Page",
    description: "Build a custom page with drag-and-drop components",
    fields: ["Page Title", "URL Slug", "Template", "Components"],
    status: "pending",
  },
];

const formatDate = (value: string | null) =>
  value ? new Date(value).toLocaleDateString() : "—";

interface TemplateInfo {
  role: "single" | "archive";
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

const Pages = () => {
  const navigate = useNavigate();
  const { data, isLoading, error } = usePagesList({ page: 1, limit: 50 });
  const deletePage = useDeletePage();
  const domainsQuery = useDomainsList();
  const collectionsQuery = useCollectionsList();
  const [pendingDelete, setPendingDelete] = useState<{ id: string; title: string } | null>(null);

  const pages = data?.pages ?? [];

  // Map a page id to the collection template slot it fills (if any), so we can
  // badge template pages and point their "View" at the dynamic base path.
  const templateByPageId = useMemo(() => {
    const map = new Map<string, TemplateInfo>();
    for (const c of collectionsQuery.data ?? []) {
      if (c.archiveTemplatePageId) {
        map.set(c.archiveTemplatePageId, {
          role: "archive",
          namePlural: c.namePlural,
          basePath: c.basePath,
          collectionId: c.id,
        });
      }
      if (c.singleTemplatePageId) {
        map.set(c.singleTemplatePageId, {
          role: "single",
          namePlural: c.namePlural,
          basePath: c.basePath,
          collectionId: c.id,
        });
      }
    }
    return map;
  }, [collectionsQuery.data]);

  // Public pages are served from the backend origin; if the tenant has a
  // (verified) custom domain, prefer that as the public base URL.
  const publicBase = useMemo(() => {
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
  }, [domainsQuery.data]);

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
        <Tabs defaultValue="existing" className="space-y-6">
          <TabsList>
            <TabsTrigger value="existing">Existing Pages</TabsTrigger>
            <TabsTrigger value="types">Page Types</TabsTrigger>
          </TabsList>

          <TabsContent value="existing">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>All Pages</CardTitle>
                <Button onClick={handleNew}>
                  <Plus className="mr-2 h-4 w-4" />
                  New Page
                </Button>
              </CardHeader>
              <CardContent>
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
                      const tpl = templateByPageId.get(page.id);
                      return (
                      <div
                        key={page.id}
                        className="flex items-center justify-between rounded-lg border p-4 transition-colors hover:bg-accent/50"
                      >
                        <div className="flex items-center gap-4">
                          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary">
                            {tpl ? (
                              <LayoutTemplate className="h-5 w-5 text-secondary-foreground" />
                            ) : (
                              <FileText className="h-5 w-5 text-secondary-foreground" />
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-medium">{page.title}</p>
                              {tpl && (
                                <Badge variant="outline" className="text-[10px] font-normal">
                                  {tpl.namePlural} {tpl.role} template
                                </Badge>
                              )}
                            </div>
                            <p className="text-sm text-muted-foreground">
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
                              Last edited {formatDate(page.editedOn ?? page.createdOn)}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <Badge variant={page.status === "published" ? "default" : "secondary"}>
                            {page.status}
                          </Badge>
                          {tpl ? (
                            <TemplateViewButton tpl={tpl} publicBase={publicBase} />
                          ) : (
                            page.status === "published" && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleViewPublic(page.slug)}
                                title="Open the public page in a new tab"
                              >
                                <ExternalLink className="mr-2 h-4 w-4" />
                                View
                              </Button>
                            )
                          )}
                          <Button variant="outline" size="sm" onClick={() => handleEdit(page.id)}>
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-destructive"
                            aria-label={`Delete ${page.title}`}
                            onClick={() =>
                              setPendingDelete({ id: page.id, title: page.title })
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
          </TabsContent>

          <TabsContent value="types" className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              {pageTypes.map((type) => {
                const Icon = type.icon;
                return (
                  <Card key={type.id} className="relative overflow-hidden">
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                            <Icon className="h-5 w-5 text-primary" />
                          </div>
                          <div>
                            <CardTitle className="text-lg">{type.title}</CardTitle>
                            <CardDescription>{type.description}</CardDescription>
                          </div>
                        </div>
                        <Badge variant={type.status === "configured" ? "default" : "secondary"}>
                          {type.status}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="mb-4">
                        <p className="text-sm font-medium text-muted-foreground mb-2">
                          Available Fields:
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {type.fields.map((field) => (
                            <Badge key={field} variant="outline" className="text-xs">
                              {field}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <Button className="w-full" onClick={handleNew}>
                        <Plus className="mr-2 h-4 w-4" />
                        Create {type.title}
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>
        </Tabs>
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
