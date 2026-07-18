import { useMemo, useRef, useState } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Upload,
  Search,
  Grid3X3,
  List,
  Image as ImageIcon,
  Video,
  FileAudio,
  File as FileIcon,
  Pencil,
  Trash2,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  useDeleteMedia,
  useMediaList,
  useUpdateMedia,
  useUploadMedia,
} from "@/hooks/useMedia";
import {
  formatFileSize,
  toMediaListItem,
  type MediaKind,
  type MediaListItem,
} from "@/lib/api/mediaUtils";
import { ApiError } from "@/lib/api";
import { toast } from "sonner";

const getMediaIcon = (type: MediaKind) => {
  switch (type) {
    case "image":
      return ImageIcon;
    case "video":
      return Video;
    case "audio":
      return FileAudio;
    default:
      return FileIcon;
  }
};

const getMediaColor = (type: MediaKind) => {
  switch (type) {
    case "image":
      return "bg-chart-1/20 text-chart-1";
    case "video":
      return "bg-chart-2/20 text-chart-2";
    case "audio":
      return "bg-chart-4/20 text-chart-4";
    default:
      return "bg-chart-3/20 text-chart-3";
  }
};

const Media = () => {
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<MediaKind | "all">("all");
  const [pendingDelete, setPendingDelete] = useState<MediaListItem | null>(null);
  const [editing, setEditing] = useState<MediaListItem | null>(null);
  const [editForm, setEditForm] = useState({ alt: "", caption: "" });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const mediaQuery = useMediaList();
  const uploadMedia = useUploadMedia();
  const updateMedia = useUpdateMedia();
  const deleteMedia = useDeleteMedia();

  const openEdit = (item: MediaListItem) => {
    setEditForm({ alt: item.alt, caption: item.caption });
    setEditing(item);
  };

  const handleEditSave = async () => {
    if (!editing) return;
    try {
      await updateMedia.mutateAsync({
        id: editing.id,
        input: { alt: editForm.alt, caption: editForm.caption },
      });
      toast.success(`Updated ${editing.name}`);
      setEditing(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  };

  const items = useMemo<MediaListItem[]>(
    () => (mediaQuery.data ?? []).map(toMediaListItem),
    [mediaQuery.data]
  );

  const filteredItems = items.filter((item) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      q === "" ||
      item.name.toLowerCase().includes(q) ||
      item.mimeType.toLowerCase().includes(q);
    const matchesType = activeTab === "all" || item.type === activeTab;
    return matchesSearch && matchesType;
  });

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const fileList = Array.from(files);
    e.target.value = "";

    for (const file of fileList) {
      try {
        await uploadMedia.mutateAsync(file);
        toast.success(`Uploaded ${file.name}`);
      } catch (err) {
        const message =
          err instanceof ApiError || err instanceof Error
            ? err.message
            : "Upload failed";
        toast.error(`${file.name}: ${message}`);
      }
    }
  };

  const handleDeleteConfirmed = async () => {
    if (!pendingDelete) return;
    try {
      await deleteMedia.mutateAsync(pendingDelete.id);
      toast.success(`Deleted ${pendingDelete.name}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setPendingDelete(null);
    }
  };

  const errorMessage =
    mediaQuery.error instanceof ApiError
      ? mediaQuery.error.status === 401
        ? "Sign in to load your media."
        : mediaQuery.error.message
      : mediaQuery.error instanceof Error
        ? mediaQuery.error.message
        : null;

  return (
    <AdminLayout title="Media Library" subtitle="Upload and manage your media files">
      <div className="space-y-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle>All Media</CardTitle>
            <div className="flex items-center gap-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search media..."
                  className="w-64 pl-9"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <div className="flex rounded-lg border">
                <Button
                  variant={viewMode === "grid" ? "secondary" : "ghost"}
                  size="icon"
                  onClick={() => setViewMode("grid")}
                  aria-label="Grid view"
                >
                  <Grid3X3 className="h-4 w-4" />
                </Button>
                <Button
                  variant={viewMode === "list" ? "secondary" : "ghost"}
                  size="icon"
                  onClick={() => setViewMode("list")}
                  aria-label="List view"
                >
                  <List className="h-4 w-4" />
                </Button>
              </div>
              <Button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadMedia.isPending}
              >
                {uploadMedia.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="mr-2 h-4 w-4" />
                )}
                Upload
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/ogg,video/quicktime"
                onChange={handleUpload}
                className="hidden"
              />
            </div>
          </CardHeader>
          <CardContent>
            <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as MediaKind | "all")}>
              <TabsList className="mb-6">
                <TabsTrigger value="all">All</TabsTrigger>
                <TabsTrigger value="image">Images</TabsTrigger>
                <TabsTrigger value="video">Videos</TabsTrigger>
                <TabsTrigger value="audio">Audio</TabsTrigger>
                <TabsTrigger value="document">Documents</TabsTrigger>
              </TabsList>

              <TabsContent value={activeTab}>
                {mediaQuery.isLoading ? (
                  <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                    {Array.from({ length: 8 }).map((_, i) => (
                      <Skeleton key={i} className="h-40 w-full rounded-lg" />
                    ))}
                  </div>
                ) : errorMessage ? (
                  <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
                    {errorMessage}
                  </div>
                ) : filteredItems.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <ImageIcon className="mb-3 h-10 w-10 text-muted-foreground" />
                    <p className="font-medium">No media yet</p>
                    <p className="text-sm text-muted-foreground">
                      Upload images or videos to use them in your pages.
                    </p>
                  </div>
                ) : viewMode === "grid" ? (
                  <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                    {filteredItems.map((item) => {
                      const Icon = getMediaIcon(item.type);
                      return (
                        <div
                          key={item.id}
                          className="group relative rounded-lg border p-4 transition-all hover:shadow-md"
                        >
                          {item.type === "image" ? (
                            <div className="mb-3 h-24 rounded-lg overflow-hidden bg-muted">
                              <img
                                src={item.url}
                                alt={item.name}
                                className="w-full h-full object-cover"
                                loading="lazy"
                              />
                            </div>
                          ) : (
                            <div
                              className={cn(
                                "mb-3 flex h-24 items-center justify-center rounded-lg",
                                getMediaColor(item.type)
                              )}
                            >
                              <Icon className="h-10 w-10" />
                            </div>
                          )}
                          <div>
                            <p className="font-medium truncate text-sm">{item.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {formatFileSize(item.size)}
                            </p>
                          </div>
                          <div className="absolute right-2 top-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                            <Button
                              variant="secondary"
                              size="icon"
                              className="h-7 w-7"
                              onClick={(e) => {
                                e.stopPropagation();
                                openEdit(item);
                              }}
                              aria-label={`Edit ${item.name}`}
                            >
                              <Pencil className="h-3 w-3" />
                            </Button>
                            <Button
                              variant="secondary"
                              size="icon"
                              className="h-7 w-7 text-destructive"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPendingDelete(item);
                              }}
                              aria-label={`Delete ${item.name}`}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {filteredItems.map((item) => {
                      const Icon = getMediaIcon(item.type);
                      return (
                        <div
                          key={item.id}
                          className="flex items-center gap-4 rounded-lg border p-3 transition-all hover:bg-accent/50"
                        >
                          {item.type === "image" ? (
                            <div className="h-12 w-12 rounded-lg overflow-hidden bg-muted flex-shrink-0">
                              <img
                                src={item.url}
                                alt={item.name}
                                className="w-full h-full object-cover"
                                loading="lazy"
                              />
                            </div>
                          ) : (
                            <div
                              className={cn(
                                "flex h-12 w-12 items-center justify-center rounded-lg flex-shrink-0",
                                getMediaColor(item.type)
                              )}
                            >
                              <Icon className="h-6 w-6" />
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="font-medium truncate">{item.name}</p>
                            <p className="text-sm text-muted-foreground">
                              {formatFileSize(item.size)} • {item.mimeType}
                            </p>
                          </div>
                          <Badge variant="outline">{item.type}</Badge>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => openEdit(item)}
                            aria-label={`Edit ${item.name}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive"
                            onClick={() => setPendingDelete(item)}
                            aria-label={`Delete ${item.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={!!editing}
        onOpenChange={(open) => !open && setEditing(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit media details</DialogTitle>
            <DialogDescription>
              Add alt text and a caption for “{editing?.name}”. Alt text improves
              accessibility and SEO.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="media-alt">Alt text</Label>
              <Input
                id="media-alt"
                value={editForm.alt}
                onChange={(e) =>
                  setEditForm((f) => ({ ...f, alt: e.target.value }))
                }
                placeholder="Describe the image for screen readers"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="media-caption">Caption</Label>
              <Textarea
                id="media-caption"
                value={editForm.caption}
                onChange={(e) =>
                  setEditForm((f) => ({ ...f, caption: e.target.value }))
                }
                placeholder="Optional caption shown alongside the media"
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEditing(null)}
              disabled={updateMedia.isPending}
            >
              Cancel
            </Button>
            <Button onClick={handleEditSave} disabled={updateMedia.isPending}>
              {updateMedia.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!pendingDelete}
        onOpenChange={(open) => !open && setPendingDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this file?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes “{pendingDelete?.name}” from storage and
              the media library. Pages that reference it will show a broken
              link until updated.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMedia.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDeleteConfirmed();
              }}
              disabled={deleteMedia.isPending}
            >
              {deleteMedia.isPending ? (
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

export default Media;
