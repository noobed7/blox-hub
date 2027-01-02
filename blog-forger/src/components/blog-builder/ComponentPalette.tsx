import { useDraggable } from "@dnd-kit/core";
import { 
  Layout, 
  Image, 
  Type, 
  Grid3X3, 
  List, 
  MessageSquare, 
  Mail, 
  Menu, 
  Search, 
  Share2, 
  Heart,
  User, 
  Minus, 
  Space, 
  Sparkles,
  PanelTop,
  PanelBottom,
  Images,
  ChefHat,
  LayoutGrid,
  Star,
  Megaphone,
  Tags,
  Columns,
  Hash,
  Calendar,
  Heading,
  ListChecks,
  Pencil,
} from "lucide-react";
import { Link2 } from "lucide-react";
import { ComponentType, BlogComponent } from "./types";
import { useSharedBlocks } from "@/hooks/useSharedBlocks";
import { pagesLabel } from "./sharedBlocks";
import { cn } from "@/lib/utils";
import { useMediaQuery } from "@/hooks/useMediaQuery";

/** What is being dragged out of the palette: a new block, or a shared one. */
export type PaletteDragData =
  | { isNew: true; type: ComponentType; shared?: undefined }
  | { isNew: true; type: ComponentType; shared: BlogComponent };

interface ComponentItemProps {
  type: ComponentType;
  label: string;
  icon: React.ReactNode;
  description: string;
}

/** A palette entry: tap to add, or (on computers) drag onto the page or a column. */
const PaletteItem = ({
  dragId,
  data,
  onAdd,
  canDrag,
  className,
  children,
}: {
  dragId: string;
  data: PaletteDragData;
  onAdd: () => void;
  canDrag: boolean;
  className: string;
  children: React.ReactNode;
}) => {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: dragId, data });

  // Note: we intentionally do NOT apply the drag transform to the source item.
  // The moving preview is rendered via <DragOverlay> in BlogBuilder, which keeps
  // this element in place (so the palette list doesn't grow/scroll while dragging).
  return (
    <div
      ref={setNodeRef}
      // Only block touch scrolling when drag is enabled (desktop). On touch
      // devices the list must scroll, and tapping adds the block.
      style={canDrag ? { touchAction: "none" } : undefined}
      {...(canDrag ? listeners : {})}
      {...attributes}
      role="button"
      onClick={onAdd}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onAdd();
        }
      }}
      className={cn(
        "flex items-center gap-3 p-3 min-h-14 rounded-lg border bg-card",
        "hover:bg-accent/50 active:bg-accent transition-colors",
        canDrag ? "cursor-grab" : "cursor-pointer",
        isDragging && "opacity-40",
        className
      )}
    >
      {children}
    </div>
  );
};

const components: ComponentItemProps[] = [
  // Layout Components
  { type: 'header', label: 'Header', icon: <PanelTop className="h-4 w-4" />, description: 'Site header with logo' },
  { type: 'hero', label: 'Hero Section', icon: <Sparkles className="h-4 w-4" />, description: 'Large banner with title' },
  { type: 'announcement-bar', label: 'Announcement Bar', icon: <Megaphone className="h-4 w-4" />, description: 'Top banner message' },
  { type: 'navigation', label: 'Navigation', icon: <Menu className="h-4 w-4" />, description: 'Menu navigation bar' },
  { type: 'two-column-layout', label: 'Two Columns', icon: <Columns className="h-4 w-4" />, description: 'Main + Sidebar layout' },
  { type: 'page-header', label: 'Page Header', icon: <Heading className="h-4 w-4" />, description: 'Page / archive title' },
  { type: 'footer', label: 'Footer', icon: <PanelBottom className="h-4 w-4" />, description: 'Site footer' },
  
  // Content Components
  { type: 'text-block', label: 'Text Block', icon: <Type className="h-4 w-4" />, description: 'Rich text content' },
  { type: 'post-meta', label: 'Post Meta', icon: <Calendar className="h-4 w-4" />, description: 'Author, date & category' },
  { type: 'share-buttons', label: 'Share Buttons', icon: <Share2 className="h-4 w-4" />, description: 'X, Facebook, copy link' },
  { type: 'like-button', label: 'Like Button', icon: <Heart className="h-4 w-4" />, description: 'Like button with a count' },
  { type: 'recipe-details', label: 'Recipe', icon: <ChefHat className="h-4 w-4" />, description: 'Ingredients, steps and notes of the recipe' },
  { type: 'ingredients-list', label: 'Ingredients', icon: <ListChecks className="h-4 w-4" />, description: 'Recipe ingredients list' },
  { type: 'image-block', label: 'Image', icon: <Image className="h-4 w-4" />, description: 'Single image with caption' },
  { type: 'image-gallery', label: 'Image Gallery', icon: <Images className="h-4 w-4" />, description: 'Grid of images' },
  
  // Category & Navigation
  { type: 'category-cards', label: 'Category Cards', icon: <Grid3X3 className="h-4 w-4" />, description: 'Category showcase grid' },
  { type: 'category-tags', label: 'Category Tags', icon: <Tags className="h-4 w-4" />, description: 'Horizontal tag list' },
  
  // Recipe/Blog Components
  { type: 'recipe-list', label: 'Recipe List', icon: <ChefHat className="h-4 w-4" />, description: 'Recipe posts with images' },
  { type: 'recipe-grid', label: 'Recipe Grid', icon: <LayoutGrid className="h-4 w-4" />, description: 'Grid of recipes' },
  { type: 'popular-recipes', label: 'Latest Recipes', icon: <Star className="h-4 w-4" />, description: 'Newest recipes sidebar' },
  { type: 'pagination', label: 'Pagination', icon: <Hash className="h-4 w-4" />, description: 'Page numbers' },
  
  // Sidebar & Widgets
  { type: 'sidebar', label: 'Sidebar', icon: <Layout className="h-4 w-4" />, description: 'Sidebar with widgets' },
  { type: 'newsletter', label: 'Newsletter', icon: <Mail className="h-4 w-4" />, description: 'Email signup form' },
  { type: 'contact-form', label: 'Contact Form', icon: <Mail className="h-4 w-4" />, description: 'Visitors send you a message' },
  { type: 'author-bio', label: 'Author Bio', icon: <User className="h-4 w-4" />, description: 'Author information' },
  { type: 'search-bar', label: 'Search Bar', icon: <Search className="h-4 w-4" />, description: 'Search functionality' },
  { type: 'social-links', label: 'Social Links', icon: <Share2 className="h-4 w-4" />, description: 'Social media links' },
  { type: 'comments-section', label: 'Comments', icon: <MessageSquare className="h-4 w-4" />, description: 'Comments section' },
  
  // Utilities
  { type: 'divider', label: 'Divider', icon: <Minus className="h-4 w-4" />, description: 'Horizontal line' },
  { type: 'spacer', label: 'Spacer', icon: <Space className="h-4 w-4" />, description: 'Empty space' },
];

const componentMetaByType = new Map(components.map((c) => [c.type, c]));

export const getComponentMeta = (type: ComponentType) =>
  componentMetaByType.get(type);

interface ComponentPaletteProps {
  searchQuery: string;
  /** Called when a component is tapped/clicked (adds it to the page). */
  onAdd?: (type: ComponentType) => void;
  /** Called when a shared block is tapped: adds a linked instance. */
  onAddShared?: (block: BlogComponent) => void;
  /** Opens renaming and deleting of one shared block. */
  onManageShared?: (sharedId: string) => void;
}

export const ComponentPalette = ({ searchQuery, onAdd, onAddShared, onManageShared }: ComponentPaletteProps) => {
  const sharedQuery = useSharedBlocks();
  const q = searchQuery.toLowerCase();
  const sharedMatches = (sharedQuery.data ?? []).filter(
    (b) =>
      b.name.toLowerCase().includes(q) ||
      (componentMetaByType.get(b.type)?.label ?? b.type).toLowerCase().includes(q)
  );
  const canDrag = useMediaQuery("(min-width: 1024px)");
  const filteredComponents = components.filter(
    c => c.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
         c.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-2">
      {sharedMatches.length > 0 && (
        <div className="space-y-2 rounded-lg border-2 border-violet-500 bg-violet-50 p-2 dark:bg-violet-950/30">
          <p className="flex items-center gap-2 px-1 text-sm font-semibold text-violet-900 dark:text-violet-100">
            <Link2 className="h-4 w-4" /> Shared blocks
          </p>
          <p className="px-1 text-xs text-violet-900/80 dark:text-violet-100/80">
            {canDrag ? "Click or drag" : "Tap"} to add a linked copy. Editing it later changes every page that uses it.
          </p>
          {sharedMatches.map((b) => {
            const meta = componentMetaByType.get(b.type);
            const block: BlogComponent = { id: `shared-${b.id}`, type: b.type, props: b.props, order: 0, sharedId: b.id };
            return (
              <div key={b.id} className="flex items-stretch gap-1">
              <PaletteItem
                dragId={`palette-shared-${b.id}`}
                data={{ isNew: true, type: b.type, shared: block }}
                onAdd={() => onAddShared?.(block)}
                canDrag={canDrag}
                className="min-w-0 flex-1 border-violet-500"
              >
                <span className="rounded-md bg-violet-600 p-2 text-white">
                  <Link2 className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{b.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {meta?.label ?? b.type} · on {pagesLabel(b.pages.length)}
                  </span>
                </span>
              </PaletteItem>
              {onManageShared && (
                <button
                  type="button"
                  aria-label={`Rename or delete ${b.name}`}
                  onClick={() => onManageShared(b.id)}
                  className="flex w-11 shrink-0 items-center justify-center rounded-lg border border-violet-500 bg-card hover:bg-accent/50"
                >
                  <Pencil className="h-4 w-4" />
                </button>
              )}
              </div>
            );
          })}
        </div>
      )}
      {filteredComponents.map(({ type, label, icon, description }) => (
        <PaletteItem
          key={type}
          dragId={`palette-${type}`}
          data={{ isNew: true, type }}
          onAdd={() => onAdd?.(type)}
          canDrag={canDrag}
          className="border-border/50 hover:border-primary/50"
        >
          <div className="p-2 rounded-md bg-primary/10 text-primary">{icon}</div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">{label}</p>
            <p className="text-xs text-muted-foreground truncate">{description}</p>
          </div>
        </PaletteItem>
      ))}
      {filteredComponents.length === 0 && sharedMatches.length === 0 && (
        <p className="text-sm text-muted-foreground text-center py-4">
          No components found
        </p>
      )}
    </div>
  );
};
