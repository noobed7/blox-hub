import { useState, useEffect } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Upload, Search, Grid3X3, List, Image, Video, FileAudio, File, Trash2, Download, Edit } from "lucide-react";
import { cn } from "@/lib/utils";
import { mediaStore, MediaItem } from "@/lib/mediaStore";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

const getMediaIcon = (type: string) => {
  switch (type) {
    case "image":
      return Image;
    case "video":
      return Video;
    case "audio":
      return FileAudio;
    default:
      return File;
  }
};

const getMediaColor = (type: string) => {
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
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("all");
  const [editingItem, setEditingItem] = useState<MediaItem | null>(null);
  const [editForm, setEditForm] = useState({ alt: "", caption: "" });

  useEffect(() => {
    const loadMedia = () => {
      const items = mediaStore.getAll();
      setMediaItems(items);
    };

    loadMedia();
    const unsubscribe = mediaStore.subscribe(loadMedia);
    return unsubscribe;
  }, []);

  const filteredItems = mediaItems.filter(item => {
    const matchesSearch = searchQuery === "" || 
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.alt?.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesType = activeTab === 'all' || item.type === activeTab;
    
    return matchesSearch && matchesType;
  });

  const toggleSelect = (id: string) => {
    setSelectedItems((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    Array.from(files).forEach(file => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const url = event.target?.result as string;
        
        let mediaType: MediaItem['type'] = 'document';
        if (file.type.startsWith('image/')) mediaType = 'image';
        else if (file.type.startsWith('video/')) mediaType = 'video';
        else if (file.type.startsWith('audio/')) mediaType = 'audio';

        if (mediaType === 'image') {
          const img = new window.Image();
          img.onload = () => {
            mediaStore.add({
              name: file.name,
              url: url,
              type: mediaType,
              size: file.size,
              dimensions: { width: img.width, height: img.height },
            });
            toast.success(`${file.name} uploaded successfully`);
          };
          img.src = url;
        } else {
          mediaStore.add({
            name: file.name,
            url: url,
            type: mediaType,
            size: file.size,
          });
          toast.success(`${file.name} uploaded successfully`);
        }
      };
      reader.readAsDataURL(file);
    });

    e.target.value = '';
  };

  const handleDelete = (id: string) => {
    if (confirm('Are you sure you want to delete this media item?')) {
      mediaStore.delete(id);
      toast.success('Media deleted successfully');
    }
  };

  const handleEdit = (item: MediaItem) => {
    setEditingItem(item);
    setEditForm({ alt: item.alt || "", caption: item.caption || "" });
  };

  const handleSaveEdit = () => {
    if (editingItem) {
      mediaStore.update(editingItem.id, {
        alt: editForm.alt,
        caption: editForm.caption,
      });
      toast.success('Media updated successfully');
      setEditingItem(null);
    }
  };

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
                >
                  <Grid3X3 className="h-4 w-4" />
                </Button>
                <Button
                  variant={viewMode === "list" ? "secondary" : "ghost"}
                  size="icon"
                  onClick={() => setViewMode("list")}
                >
                  <List className="h-4 w-4" />
                </Button>
              </div>
              <label htmlFor="media-upload-main">
                <Button asChild>
                  <span className="cursor-pointer">
                    <Upload className="mr-2 h-4 w-4" />
                    Upload
                  </span>
                </Button>
              </label>
              <input
                id="media-upload-main"
                type="file"
                multiple
                accept="image/*,video/*,audio/*"
                onChange={handleUpload}
                className="hidden"
              />
            </div>
          </CardHeader>
          <CardContent>
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="mb-6">
                <TabsTrigger value="all">All</TabsTrigger>
                <TabsTrigger value="image">Images</TabsTrigger>
                <TabsTrigger value="video">Videos</TabsTrigger>
                <TabsTrigger value="audio">Audio</TabsTrigger>
                <TabsTrigger value="document">Documents</TabsTrigger>
              </TabsList>

              <TabsContent value={activeTab}>
                {viewMode === "grid" ? (
                  <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                    {filteredItems.map((item) => {
                      const Icon = getMediaIcon(item.type);
                      const isSelected = selectedItems.includes(item.id);
                      return (
                        <div
                          key={item.id}
                          onClick={() => toggleSelect(item.id)}
                          className={cn(
                            "group relative cursor-pointer rounded-lg border p-4 transition-all hover:shadow-md",
                            isSelected && "border-primary ring-2 ring-primary/20"
                          )}
                        >
                          {item.type === 'image' ? (
                            <div className="mb-3 h-24 rounded-lg overflow-hidden bg-muted">
                              <img 
                                src={item.url} 
                                alt={item.alt || item.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          ) : (
                            <div className={cn(
                              "mb-3 flex h-24 items-center justify-center rounded-lg",
                              getMediaColor(item.type)
                            )}>
                              <Icon className="h-10 w-10" />
                            </div>
                          )}
                          <div>
                            <p className="font-medium truncate text-sm">{item.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {(item.size / 1024 / 1024).toFixed(2)} MB
                            </p>
                          </div>
                          <div className="absolute right-2 top-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                            <Button 
                              variant="secondary" 
                              size="icon" 
                              className="h-7 w-7"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleEdit(item);
                              }}
                            >
                              <Edit className="h-3 w-3" />
                            </Button>
                            <Button 
                              variant="secondary" 
                              size="icon" 
                              className="h-7 w-7 text-destructive"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDelete(item.id);
                              }}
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
                      const isSelected = selectedItems.includes(item.id);
                      return (
                        <div
                          key={item.id}
                          onClick={() => toggleSelect(item.id)}
                          className={cn(
                            "flex cursor-pointer items-center gap-4 rounded-lg border p-3 transition-all hover:bg-accent/50",
                            isSelected && "border-primary bg-primary/5"
                          )}
                        >
                          {item.type === 'image' ? (
                            <div className="h-12 w-12 rounded-lg overflow-hidden bg-muted flex-shrink-0">
                              <img 
                                src={item.url} 
                                alt={item.alt || item.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          ) : (
                            <div className={cn(
                              "flex h-12 w-12 items-center justify-center rounded-lg flex-shrink-0",
                              getMediaColor(item.type)
                            )}>
                              <Icon className="h-6 w-6" />
                            </div>
                          )}
                          <div className="flex-1">
                            <p className="font-medium">{item.name}</p>
                            <p className="text-sm text-muted-foreground">
                              {(item.size / 1024 / 1024).toFixed(2)} MB • {item.uploadedAt.toLocaleDateString()}
                            </p>
                          </div>
                          <Badge variant="outline">{item.type}</Badge>
                          <div className="flex gap-1">
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-8 w-8"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleEdit(item);
                              }}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-8 w-8 text-destructive"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDelete(item.id);
                              }}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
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

      {/* Edit Dialog */}
      <Dialog open={!!editingItem} onOpenChange={() => setEditingItem(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Media</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Alt Text</Label>
              <Input
                value={editForm.alt}
                onChange={(e) => setEditForm({ ...editForm, alt: e.target.value })}
                placeholder="Describe the image"
              />
            </div>
            <div className="space-y-2">
              <Label>Caption</Label>
              <Input
                value={editForm.caption}
                onChange={(e) => setEditForm({ ...editForm, caption: e.target.value })}
                placeholder="Optional caption"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingItem(null)}>
              Cancel
            </Button>
            <Button onClick={handleSaveEdit}>
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
};

export default Media;
