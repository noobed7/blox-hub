import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Search, Upload, Image as ImageIcon, Check } from "lucide-react";
import { mediaStore, MediaItem } from "@/lib/mediaStore";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface MediaPickerProps {
  open: boolean;
  onClose: () => void;
  onSelect: (media: MediaItem) => void;
  type?: 'image' | 'video' | 'audio' | 'all';
  multiple?: boolean;
}

export const MediaPicker = ({ open, onClose, onSelect, type = 'all', multiple = false }: MediaPickerProps) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [activeTab, setActiveTab] = useState<string>(type === 'all' ? 'all' : type);

  useEffect(() => {
    const loadMedia = () => {
      const items = mediaStore.getAll();
      setMediaItems(items);
    };

    loadMedia();
    const unsubscribe = mediaStore.subscribe(loadMedia);
    return () => {
      unsubscribe();
    };
  }, []);

  const filteredItems = mediaItems.filter(item => {
    const matchesSearch = searchQuery === "" || 
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.alt?.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesType = activeTab === 'all' || item.type === activeTab;
    
    return matchesSearch && matchesType;
  });

  const handleSelect = () => {
    const selected = mediaItems.find(item => item.id === selectedId);
    if (selected) {
      onSelect(selected);
      onClose();
      setSelectedId(null);
    }
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    Array.from(files).forEach(file => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const url = event.target?.result as string;
        
        // Determine type
        let mediaType: MediaItem['type'] = 'document';
        if (file.type.startsWith('image/')) mediaType = 'image';
        else if (file.type.startsWith('video/')) mediaType = 'video';
        else if (file.type.startsWith('audio/')) mediaType = 'audio';

        // For images, get dimensions
        if (mediaType === 'image') {
          const img = new Image();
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

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Select Media</DialogTitle>
        </DialogHeader>

        <div className="flex gap-3 items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search media..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <label htmlFor="media-upload">
            <Button variant="outline" asChild>
              <span className="cursor-pointer">
                <Upload className="mr-2 h-4 w-4" />
                Upload
              </span>
            </Button>
          </label>
          <input
            id="media-upload"
            type="file"
            multiple
            accept={type === 'image' ? 'image/*' : type === 'video' ? 'video/*' : type === 'audio' ? 'audio/*' : '*'}
            onChange={handleUpload}
            className="hidden"
          />
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col">
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="image">Images</TabsTrigger>
            <TabsTrigger value="video">Videos</TabsTrigger>
            <TabsTrigger value="audio">Audio</TabsTrigger>
          </TabsList>

          <TabsContent value={activeTab} className="flex-1 mt-4">
            <ScrollArea className="h-[calc(80vh-240px)]">
              {filteredItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
                  <ImageIcon className="h-16 w-16 mb-4 opacity-20" />
                  <p>No media found</p>
                  <p className="text-sm">Upload files to get started</p>
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-4">
                  {filteredItems.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => setSelectedId(item.id)}
                      className={cn(
                        "relative cursor-pointer rounded-lg border-2 p-2 transition-all hover:shadow-md",
                        selectedId === item.id ? "border-primary ring-2 ring-primary/20" : "border-border"
                      )}
                    >
                      {selectedId === item.id && (
                        <div className="absolute -top-2 -right-2 bg-primary text-primary-foreground rounded-full p-1">
                          <Check className="h-4 w-4" />
                        </div>
                      )}
                      
                      {item.type === 'image' ? (
                        <div className="aspect-square bg-muted rounded overflow-hidden mb-2">
                          <img 
                            src={item.url} 
                            alt={item.alt || item.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ) : (
                        <div className="aspect-square bg-muted rounded flex items-center justify-center mb-2">
                          <ImageIcon className="h-12 w-12 text-muted-foreground" />
                        </div>
                      )}
                      
                      <p className="text-xs font-medium truncate">{item.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {(item.size / 1024 / 1024).toFixed(2)} MB
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </TabsContent>
        </Tabs>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSelect} disabled={!selectedId}>
            Select Media
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
