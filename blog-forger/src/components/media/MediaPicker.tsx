import { useMemo, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, Upload, Image as ImageIcon, Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useMediaList, useUploadMedia } from "@/hooks/useMedia";
import {
  formatFileSize,
  toMediaListItem,
  type MediaKind,
  type MediaListItem,
} from "@/lib/api/mediaUtils";
import { ApiError } from "@/lib/api";

/**
 * Shape passed to `onSelect`. Kept structurally compatible with how existing
 * call sites (e.g. PropertyPanel) read `.url`, `.name`, and `.alt`.
 */
export type SelectedMedia = MediaListItem & { alt?: string };

interface MediaPickerProps {
  open: boolean;
  onClose: () => void;
  onSelect: (media: SelectedMedia) => void;
  type?: MediaKind | "all";
  /** Reserved for future multi-select support. Currently single-select only. */
  multiple?: boolean;
}

const ACCEPT_BY_KIND: Record<MediaKind | "all", string> = {
  all: "image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/ogg,video/quicktime",
  image: "image/png,image/jpeg,image/webp,image/gif",
  video: "video/mp4,video/webm,video/ogg,video/quicktime",
  audio: "audio/*",
  document: "*",
};

export const MediaPicker = ({
  open,
  onClose,
  onSelect,
  type = "all",
}: MediaPickerProps) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<MediaKind | "all">(
    type === "all" ? "all" : type
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  const mediaQuery = useMediaList();
  const uploadMedia = useUploadMedia();

  const items = useMemo<SelectedMedia[]>(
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

  const handleConfirm = () => {
    const picked = items.find((item) => item.id === selectedId);
    if (!picked) return;
    onSelect(picked);
    onClose();
    setSelectedId(null);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const fileList = Array.from(files);
    e.target.value = "";

    let lastUploadedId: string | null = null;
    for (const file of fileList) {
      try {
        const record = await uploadMedia.mutateAsync(file);
        lastUploadedId = record.id;
        toast.success(`Uploaded ${file.name}`);
      } catch (err) {
        const message =
          err instanceof ApiError || err instanceof Error
            ? err.message
            : "Upload failed";
        toast.error(`${file.name}: ${message}`);
      }
    }
    if (lastUploadedId) setSelectedId(lastUploadedId);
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
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-4xl h-[92dvh] sm:h-[80vh] flex flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle>Select Media</DialogTitle>
        </DialogHeader>

        <div className="flex gap-2 sm:gap-3 items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search media..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <Button
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadMedia.isPending}
          >
            {uploadMedia.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Upload className="mr-2 h-4 w-4" />
            )}
            <span className="hidden sm:inline">Upload</span>
            <span className="sm:hidden">Add</span>
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={ACCEPT_BY_KIND[type]}
            onChange={handleUpload}
            className="hidden"
          />
        </div>

        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as MediaKind | "all")}
          className="flex-1 min-h-0 flex flex-col"
        >
          <TabsList className="grid w-full grid-cols-4 h-11 sm:inline-flex sm:w-auto sm:h-10">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="image">Images</TabsTrigger>
            <TabsTrigger value="video">Videos</TabsTrigger>
            <TabsTrigger value="audio">Audio</TabsTrigger>
          </TabsList>

          <TabsContent value={activeTab} className="flex-1 min-h-0 mt-4 overflow-y-auto">
            <div>
              {mediaQuery.isLoading ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <Skeleton key={i} className="aspect-square w-full rounded-lg" />
                  ))}
                </div>
              ) : errorMessage ? (
                <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
                  {errorMessage}
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
                  <ImageIcon className="h-16 w-16 mb-4 opacity-20" />
                  <p>No media found</p>
                  <p className="text-sm">Upload files to get started</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
                  {filteredItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={cn(
                        "relative cursor-pointer rounded-lg border-2 p-2 text-left transition-all hover:shadow-md min-h-[44px]",
                        selectedId === item.id
                          ? "border-primary ring-2 ring-primary/20"
                          : "border-border"
                      )}
                    >
                      {selectedId === item.id && (
                        <div className="absolute top-0 right-0 sm:-top-2 sm:-right-2 bg-primary text-primary-foreground rounded-full p-1">
                          <Check className="h-4 w-4" />
                        </div>
                      )}

                      {item.type === "image" ? (
                        <div className="aspect-square bg-muted rounded overflow-hidden mb-2">
                          <img
                            src={item.url}
                            alt={item.name}
                            className="w-full h-full object-cover"
                            loading="lazy"
                          />
                        </div>
                      ) : (
                        <div className="aspect-square bg-muted rounded flex items-center justify-center mb-2">
                          <ImageIcon className="h-12 w-12 text-muted-foreground" />
                        </div>
                      )}

                      <p className="text-xs font-medium truncate">{item.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatFileSize(item.size)}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleConfirm} disabled={!selectedId}>
            Select Media
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
