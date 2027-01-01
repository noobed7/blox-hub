import { SHARED_RING, SharedBadge, useSharedInfo } from "./sharedBlocks";
import { useState, useEffect } from "react";
import DOMPurify from "dompurify";
import { BlogComponent } from "./types";
import { cn } from "@/lib/utils";
import { ShareButtons } from "./ShareButtons";
import { 
  Search, 
  Menu, 
  Facebook, 
  Instagram, 
  Twitter, 
  Mail,
  User,
  MessageSquare,
  Clock,
  Users,
  GripVertical,
  Trash2,
  Heart,
  Flame,
  X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { StyledBlock } from "./StyledBlock";
import { SocialIcon } from "./SocialIcon";
import { RecipeDetails } from "./RecipeDetails";
import type { Recipe } from "@/lib/recipe";
import { mergeWithDefaults, applyBinding, type StyleProps, type DataContext } from "./schema";
import { Youtube, Linkedin, Link2, Megaphone, Calendar } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Image as ImageIcon } from "lucide-react";
import { safeHref } from "@/lib/links";

/** Picks dark or light text so copy stays readable on an author-chosen background colour. */
const readableOn = (bg?: string): { fg: string; soft: string } | null => {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec((bg ?? '').trim());
  if (!m) return null;
  const hex = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1];
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const dark = (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.6;
  return dark ? { fg: '#ffffff', soft: 'rgba(255,255,255,0.8)' } : { fg: '#111111', soft: 'rgba(17,17,17,0.75)' };
};

/** Empty-image placeholder so the owner sees where a photo will go. */
const ImagePlaceholder = ({ className, label }: { className?: string; label: string }) => (
  <div className={cn("flex flex-col items-center justify-center gap-1 bg-muted text-muted-foreground text-xs border border-dashed rounded-lg", className)}>
    <ImageIcon className="h-6 w-6 opacity-50" />
    <span>{label}</span>
  </div>
);


const SOCIAL_ICON_MAP: Record<string, LucideIcon> = {
  Facebook,
  Instagram,
  Twitter,
  Mail,
  YouTube: Youtube,
  LinkedIn: Linkedin,
  Website: Link2,
};

const categoryNames = (rec: { category?: string; categories?: { name: string }[] }): string =>
  rec.categories?.length ? rec.categories.map((c) => c.name).join(', ') : rec.category ?? '';

type RecipeItem = {
  title?: string;
  excerpt?: string;
  image?: string;
  category?: string;
  /** All categories of the entry (the public site links each to its category page). */
  categories?: { name: string; link?: string }[];
  prepTime?: string;
  cookTime?: string;
  servings?: string;
  date?: string;
  author?: string;
  authorPrefix?: string;
  link?: string;
};

/** "Written by X · date" line under a card title (sample author in the builder). */
const CardByline = ({ rec, showDate = true }: { rec: RecipeItem; showDate?: boolean }) => {
  const date = showDate ? rec.date : "";
  const author = rec.author || "Author name";
  return (
    <p className="text-xs uppercase tracking-wide text-muted-foreground">
      {`${rec.authorPrefix || "Written by"} ${author}`}
      {date ? ` · ${date}` : ""}
    </p>
  );
};
type TagItem = { label: string; link: string };

const TAG_TEXT_SIZE: Record<string, string> = { xs: "text-xs", sm: "text-sm", base: "text-base", lg: "text-lg", xl: "text-xl" };

/** Title size override for post cards; empty keeps each card type's own size. */
const CARD_TITLE_SIZE: Record<string, string> = { lg: "text-2xl sm:text-3xl", xl: "text-3xl sm:text-4xl" };
const cardTitleSize = (props: Record<string, unknown>, fallback: string) => CARD_TITLE_SIZE[props.titleSize as string] ?? fallback;
/** Excerpt that shows in full, in the body font and the main text colour. */
const FULL_EXCERPT_STYLE: React.CSSProperties = { fontFamily: 'var(--font-body, sans-serif)' };

interface ComponentPreviewProps {
  component: BlogComponent;
  isSelected: boolean;
  onSelect?: (id: string) => void;
  onDelete?: (id: string) => void;
  /** Optional sample data so bound components preview realistic content. */
  dataContext?: DataContext;
}

// Nested sortable item for two-column layout
interface NestedSortableItemProps {
  component: BlogComponent;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  dataContext?: DataContext;
}

const NestedSortableItem = ({ component, isSelected, onSelect, onDelete, dataContext }: NestedSortableItemProps) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: component.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "relative group",
        isDragging && "opacity-50 z-50"
      )}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(component.id);
      }}
    >
      <div className={cn(
        "absolute left-0 top-0 -translate-x-full pr-2 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col gap-1 z-10",
        isSelected && "opacity-100"
      )}>
        <button
          {...attributes}
          {...listeners}
          className="p-1 rounded bg-muted hover:bg-muted/80 cursor-grab active:cursor-grabbing"
          onClick={(e) => e.stopPropagation()}
        >
          <GripVertical className="h-3 w-3 text-muted-foreground" />
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete(component.id);
          }}
          className="p-1 rounded bg-destructive/10 hover:bg-destructive/20 text-destructive"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      </div>
      <ComponentPreview component={component} isSelected={isSelected} dataContext={dataContext} />
    </div>
  );
};

// Droppable zone for nested components
interface NestedDropZoneProps {
  id: string;
  components: BlogComponent[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  label: string;
  width: number;
  gap?: number;
  dataContext?: DataContext;
}

const NestedDropZone = ({ id, components, selectedId, onSelect, onDelete, label, width, gap = 40, dataContext }: NestedDropZoneProps) => {
  const { setNodeRef, isOver } = useDroppable({ id });
  const basis = `calc(${width}% - ${((gap * width) / 100).toFixed(2)}px)`;

  return (
    <div style={{ flex: `0 1 ${basis}` }} className="w-full min-w-0 lg:w-auto">
      <div
        ref={setNodeRef}
        className={cn(
          "min-h-[200px] border-2 border-dashed rounded-lg transition-colors",
          isOver && "border-primary bg-primary/5",
          components.length === 0 && "flex items-center justify-center"
        )}
      >
        {components.length === 0 ? (
          <div className="text-center p-6 text-muted-foreground">
            <p className="font-medium mb-1">{label}</p>
            <p className="text-xs">Drag components here</p>
          </div>
        ) : (
          <SortableContext
            items={components.map(c => c.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="p-2 space-y-2">
              {components.map((component) => (
                <NestedSortableItem
                  key={component.id}
                  component={component}
                  isSelected={selectedId === component.id}
                  onSelect={onSelect}
                  onDelete={onDelete}
                  dataContext={dataContext}
                />
              ))}
            </div>
          </SortableContext>
        )}
      </div>
    </div>
  );
};

export const ComponentPreview = ({ component, isSelected, dataContext }: ComponentPreviewProps) => {
  const { type } = component;
  const sharedInfo = useSharedInfo(component.sharedId);
  // Merge stored props over schema defaults so every field has a value and
  // previously "ignored" props are honored consistently.
  const merged = mergeWithDefaults(type, component.props);
  // Apply data binding when a sample/data context is available (template preview).
  const props = applyBinding({ id: component.id, type, props: merged }, dataContext);

  const renderComponent = () => {
    switch (type) {
      case 'header': {
        const HeaderComponent = () => {
          const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
          const [searchOpen, setSearchOpen] = useState(false);
          const [searchQuery, setSearchQuery] = useState('');
          
          // Handle ESC key to close search and clear query on close
          useEffect(() => {
            const handleEscape = (e: KeyboardEvent) => {
              if (e.key === 'Escape' && searchOpen) {
                setSearchOpen(false);
                setSearchQuery('');
              }
            };
            
            if (searchOpen) {
              document.addEventListener('keydown', handleEscape);
            } else {
              // Clear search query when dialog closes
              setSearchQuery('');
            }
            
            return () => document.removeEventListener('keydown', handleEscape);
          }, [searchOpen]);
          
          const titleSize = (props.titleSize as string) || 'xl';
          const titleFont = (props.titleFont as string) || 'heading';
          const titleColor = (props.titleColor as string) || 'hsl(var(--foreground))';
          const titleAlign = (props.titleAlign as string) || 'left';
          // Where the logo and title link to; unset or unsafe values mean the home page.
          const titleLink = safeHref(props.titleLink);
          const logoSize = (props.logoSize as string) || 'md';
          const bgColor = (props.backgroundColor as string) || 'hsl(var(--background))';
          const showMenu = (props.showMenu as boolean) ?? true;
          const showSearch = (props.showSearch as boolean) ?? true;
          const sticky = (props.sticky as boolean) ?? false;
          const titleItalic = props.titleStyle === 'italic';
          const titleWrap = (props.titleWrap as boolean) === true;
          const titleWeightClass = props.titleWeight === 'light' ? 'font-light' : props.titleWeight === 'normal' ? 'font-normal' : 'font-bold';
          const navItems = (props.navItems as { label: string; link: string }[]) || [];
          const hasMenu = showMenu && navItems.length > 0;
          // Keep equal-width side slots when the title is centred so it stays centred.
          const reserveSides = titleAlign === 'center';
          
          const sizeClasses: Record<string, string> = {
            'sm': 'text-sm',
            'base': 'text-base',
            'lg': 'text-lg',
            'xl': 'text-xl',
            '2xl': 'text-2xl',
            '3xl': 'text-3xl',
          };
          
          const fontFamilies: Record<string, string> = {
            'heading': 'var(--font-heading, serif)',
            'body': 'var(--font-body, sans-serif)',
            'mono': 'var(--font-mono, monospace)',
          };
          
          const logoSizes: Record<string, string> = {
            'sm': 'h-6',
            'md': 'h-8',
            'lg': 'h-10',
            'xl': 'h-12',
          };
          
          const alignClasses: Record<string, string> = {
            'left': 'justify-start',
            'center': 'justify-center',
            'right': 'justify-end',
          };
          
        return (
            <>
              <header 
                className={cn("flex items-center gap-2 px-2 py-2 min-h-14 border-b relative", sticky && "sticky top-0 z-30")}
                style={{ 
                  backgroundColor: bgColor,
            borderColor: 'hsl(var(--border, var(--foreground) / 0.1))',
                }}
              >
                {/* Left Section */}
                {(hasMenu || reserveSides) && (
                <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center">
                  {hasMenu && (
                    <button 
                      onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                      className="flex h-11 w-11 cursor-pointer items-center justify-center hover:opacity-70 transition-opacity"
                      aria-label="Open menu"
                    >
                      <Menu className="h-5 w-5" style={{ color: 'hsl(var(--foreground) / 0.6)' }} />
                    </button>
                  )}
                </div>
                )}
                
                {/* Center Section - Logo + Title */}
                <div 
                  className={`flex flex-1 items-center gap-3 min-w-0 px-2 ${alignClasses[titleAlign]}`}
                >
                  {props.logo && (
                    <a href={titleLink} onClick={(e) => e.preventDefault()} className="flex flex-shrink-0 items-center" aria-label={(props.title as string) || 'Logo'}>
                      <img 
                        src={props.logo as string} 
                        alt={(props.title as string) || 'Logo'}
                        className={`${logoSizes[logoSize]} w-auto object-contain flex-shrink-0`}
                      />
                    </a>
                  )}
                  {props.title && (
                    <a 
                      href={titleLink}
                      onClick={(e) => e.preventDefault()}
                      className={cn("min-w-0", sizeClasses[titleSize], titleWeightClass, titleWrap ? "break-words" : "truncate", titleWrap && titleAlign === 'center' && "text-center")}
                      style={{ 
                        fontFamily: fontFamilies[titleFont],
                        color: titleColor,
                        fontStyle: titleItalic ? 'italic' : undefined,
                      }}
                    >
                      {props.title as string}
                    </a>
                  )}
                  {!props.logo && !props.title && (
                    <span 
                      className={`${sizeClasses[titleSize]} font-bold text-muted-foreground`}
                      style={{ 
                        fontFamily: fontFamilies[titleFont],
                      }}
                    >
                      Blog Title
                    </span>
                  )}
                </div>
                
                {/* Right Section */}
                {(showSearch || reserveSides) && (
                <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center">
                  {showSearch && (
                    <button
                      onClick={() => setSearchOpen(true)}
                      className="flex h-11 w-11 cursor-pointer items-center justify-center hover:opacity-70 transition-opacity"
                      aria-label="Open search"
                    >
                      <Search className="h-5 w-5" style={{ color: 'hsl(var(--foreground) / 0.6)' }} />
                    </button>
                  )}
                </div>
                )}
              </header>
              
              {/* Mobile Menu: full-screen, large serif links (mirrors backend PublicHeader) */}
              {mobileMenuOpen && navItems.length > 0 && (
                <div
                  className="fixed inset-0 z-50 flex flex-col overflow-y-auto"
                  style={{ backgroundColor: bgColor }}
                  role="dialog"
                  aria-modal="true"
                >
                  <div className="flex h-14 items-center justify-end px-2">
                    <button
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex h-11 w-11 cursor-pointer items-center justify-center hover:opacity-70 transition-opacity"
                      aria-label="Close menu"
                    >
                      <X className="h-6 w-6" style={{ color: 'hsl(var(--foreground))' }} />
                    </button>
                  </div>
                  <nav className="px-6 pb-10 pt-4">
                    <ul className="list-none space-y-2">
                      {navItems.map((item, index) => (
                        <li key={index}>
                          <a
                            href={item.link}
                            className="flex min-h-12 items-center py-2 text-4xl leading-tight hover:opacity-70 transition-opacity"
                            style={{ fontFamily: fontFamilies['heading'], color: 'hsl(var(--foreground))' }}
                            onClick={(e) => {
                              e.preventDefault();
                              setMobileMenuOpen(false);
                            }}
                          >
                            {item.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </nav>
                </div>
              )}

              {/* Search Dialog */}
              {searchOpen && (
                <div 
                  className="fixed inset-0 z-50 flex items-start justify-center pt-4 sm:pt-20"
                  onClick={() => setSearchOpen(false)}
                >
                  {/* Backdrop */}
                  <div 
                    className="absolute inset-0 bg-black/50 backdrop-blur-sm"
                  />
                  
                  {/* Search Panel */}
                  <div 
                    className="relative w-full max-w-2xl mx-3 shadow-2xl rounded-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200"
                    style={{ 
                      backgroundColor: bgColor,
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* Search Header */}
                    <div 
                      className="flex items-center gap-3 p-4 border-b"
                      style={{ 
                        borderColor: 'hsl(var(--border, var(--foreground) / 0.1))',
                      }}
                    >
                      <Search className="h-5 w-5 flex-shrink-0" style={{ color: 'hsl(var(--foreground) / 0.4)' }} />
                      <input
                        type="text"
                        placeholder="Search blog posts, recipes, articles..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        autoFocus
                        className="flex-1 bg-transparent border-none outline-none text-base"
                        style={{ 
                          fontFamily: fontFamilies['body'],
                          color: 'hsl(var(--foreground))',
                        }}
                      />
                      <button 
                        onClick={() => setSearchOpen(false)}
                        className="flex h-11 w-11 cursor-pointer items-center justify-center hover:bg-accent rounded-full transition-all flex-shrink-0"
                        aria-label="Close search"
                      >
                        <X className="h-5 w-5" style={{ color: 'hsl(var(--foreground) / 0.6)' }} />
                      </button>
                    </div>
                    
                    {/* Search Results */}
                    <div className="p-4 max-h-96 overflow-y-auto">
                      {searchQuery.trim() === '' ? (
                        <div className="text-center py-12">
                          <Search className="h-12 w-12 mx-auto mb-4 opacity-20" style={{ color: 'hsl(var(--foreground))' }} />
                          <p className="text-sm" style={{ color: 'hsl(var(--foreground) / 0.5)' }}>
                            Start typing to search...
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {/* Mock search results */}
                          <div className="text-center py-12">
                            <p className="text-sm" style={{ color: 'hsl(var(--foreground) / 0.5)' }}>
                              No results found for "<span className="font-semibold">{searchQuery}</span>"
                            </p>
                            <p className="text-xs mt-2" style={{ color: 'hsl(var(--foreground) / 0.4)' }}>
                              Try different keywords
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                    
                    {/* Search Footer */}
                    <div 
                      className="flex items-center justify-between px-4 py-3 border-t text-xs"
                      style={{ 
                        borderColor: 'hsl(var(--border, var(--foreground) / 0.1))',
                        color: 'hsl(var(--foreground) / 0.4)',
                      }}
                    >
                      <span>Press ESC to close</span>
                      <span>⌘K for quick search</span>
                    </div>
                  </div>
                </div>
              )}
            </>
        );
        };
        
        return <HeaderComponent />;
      }

      case 'hero': {
        const heroAlign = (props.alignment as string) || 'center';
        const heroAlignClass = heroAlign === 'left' ? 'text-left' : heroAlign === 'right' ? 'text-right' : 'text-center';
        const heroBlockAlign = heroAlign === 'left' ? '' : heroAlign === 'right' ? 'ml-auto' : 'mx-auto';
        return (
          <div 
            className={cn("relative py-12 px-4 md:py-16", heroAlignClass)}
            style={
              !props.backgroundImage && props.backgroundColor
                ? { backgroundColor: props.backgroundColor as string }
                : {
                    backgroundImage: props.backgroundImage 
                      ? `linear-gradient(to bottom, hsl(var(--primary) / 0.1), hsl(var(--background))), url(${props.backgroundImage})`
                      : `linear-gradient(to bottom, hsl(var(--primary) / 0.1), hsl(var(--background)))`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                  }
            }
          >
            {props.backgroundImage && (
              <div 
                className="absolute inset-0" 
                style={{ 
                  backgroundColor: 'hsl(var(--background))',
                  opacity: (props.overlayOpacity as number) ?? 0.6 
                }}
              />
            )}
            <div className="relative z-10">
              <h1 className="text-3xl md:text-4xl font-bold mb-4 break-words" style={{
                fontFamily: 'var(--font-heading, serif)',
                color: 'hsl(var(--foreground))',
              }}>
                {props.title as string}
              </h1>
              {!!props.subtitle && (
                <p className={cn("text-base md:text-lg max-w-2xl", heroBlockAlign)} style={{ color: 'hsl(var(--foreground) / 0.7)' }}>
                  {props.subtitle as string}
                </p>
              )}
              {(props.showSearch as boolean) !== false && (
                <div className={cn("mt-6 max-w-md", heroBlockAlign)}>
                  <div className={cn(props.searchButtonText ? "flex items-stretch gap-2" : "")}>
                    <div className={cn("relative", !!props.searchButtonText && "min-w-0 flex-1")}>
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: 'hsl(var(--foreground) / 0.6)' }} />
                      <Input 
                        placeholder={(props.searchPlaceholder as string) || "Search..."} 
                        className="pl-10 h-11 text-base backdrop-blur"
                        style={{
                          backgroundColor: 'hsl(var(--background) / 0.8)',
                          borderColor: 'hsl(var(--border, var(--foreground) / 0.2))',
                        }}
                      />
                    </div>
                    {!!props.searchButtonText && (
                      <button
                        type="button"
                        className="inline-flex h-11 flex-shrink-0 items-center justify-center px-4 text-sm font-medium uppercase tracking-wide"
                        style={{
                          backgroundColor: (props.searchButtonColor as string) || 'hsl(var(--primary))',
                          color: (props.searchButtonTextColor as string) || 'hsl(var(--primary-foreground, var(--background)))',
                          fontFamily: 'var(--font-ui, sans-serif)',
                        }}
                      >
                        {props.searchButtonText as string}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      }

      case 'navigation': {
        const navItems = (props.items as { label: string; link: string }[]) || [
          { label: 'Home', link: '/' },
          { label: 'Recipes', link: '/recipes' },
          { label: 'About', link: '/about' },
          { label: 'Contact', link: '/contact' },
        ];
        const navVertical = props.variant === 'vertical';
        return (
          <nav className={cn(
            "flex gap-x-5 gap-y-0 px-4 py-1 border-b",
            navVertical ? "flex-col" : "flex-wrap",
            props.alignment === 'center' && "justify-center items-center",
            props.alignment === 'right' && "justify-end items-end"
          )} style={{ borderColor: 'hsl(var(--border, var(--foreground) / 0.1))' }}>
            {navItems.map((item, i) => (
              <a 
                key={i} 
                href={item.link}
                className="inline-flex min-h-11 items-center text-sm font-medium uppercase tracking-wide transition-colors"
                style={{ 
                  color: 'hsl(var(--foreground) / 0.7)',
                  fontFamily: 'var(--font-body, sans-serif)',
                }}
              >
                {item.label}
              </a>
            ))}
          </nav>
        );
      }

      case 'text-block': {
        const textSize = (props.fontSize as string) || 'medium';
        const proseSize = textSize === 'small' ? 'prose-sm' : textSize === 'large' ? 'prose-lg' : 'prose';
        return (
          <div className={cn(
            "dark:prose-invert max-w-none p-4",
            proseSize,
            props.maxWidth === 'narrow' && "max-w-2xl mx-auto",
            props.maxWidth === 'medium' && "max-w-4xl mx-auto"
          )}>
            <div 
              dangerouslySetInnerHTML={{ 
                __html: DOMPurify.sanitize((props.content as string) || '<p>Start writing your content here...</p>') 
              }} 
            />
          </div>
        );
      }

      case 'image-block':
        return (
          <figure className={cn(
            "p-4",
            (props.fullWidthOnMobile as boolean) === true && "max-sm:px-0",
            props.alignment === 'center' && "text-center",
            props.alignment === 'right' && "text-right"
          )}>
            {props.src ? (
              <img
                src={props.src as string}
                alt={(props.alt as string) || (props.caption as string) || ''}
                className={cn(
                  "h-auto inline-block w-full",
                  (props.rounded as boolean) !== false && ((props.fullWidthOnMobile as boolean) === true ? "sm:rounded-lg" : "rounded-lg"),
                  props.size === 'small' && "max-w-xs",
                  (!props.size || props.size === 'medium') && "max-w-md",
                  props.size === 'large' && "max-w-2xl",
                  (props.fullWidthOnMobile as boolean) === true && "max-sm:max-w-none"
                )}
              />
            ) : (
              <ImagePlaceholder
                label="Choose an image in the side panel (hidden on the live page until set)"
                className={cn(
                  "w-full h-40 px-4 text-center",
                  props.size === 'small' && "max-w-xs",
                  (!props.size || props.size === 'medium') && "max-w-md",
                  props.size === 'large' && "max-w-2xl"
                )}
              />
            )}
            {props.caption && (
              <figcaption className={cn("mt-2 text-sm text-muted-foreground", (props.fullWidthOnMobile as boolean) === true && "max-sm:px-4")}>
                {props.caption as string}
              </figcaption>
            )}
          </figure>
        );

      case 'image-gallery': {
        const galleryImages = (props.images as { src: string; alt: string; category: string }[]) || [];
        const columns = (props.columns as number) || 4;
        return (
          <div className={cn(
            "grid gap-4 p-4",
            columns === 2 && "grid-cols-2",
            columns === 3 && "grid-cols-2 md:grid-cols-3",
            columns === 4 && "grid-cols-2 md:grid-cols-4"
          )}>
            {galleryImages.map((img, i) => (
              <div key={i} className="relative group overflow-hidden rounded-lg aspect-square">
                {img.src ? (
                  <img
                    src={img.src}
                    alt={img.alt || img.category || ''}
                    className="w-full h-full object-cover transition-transform group-hover:scale-105"
                  />
                ) : (
                  <ImagePlaceholder label="No photo yet" className="w-full h-full rounded-none" />
                )}
                {(props.showOverlay as boolean) !== false && !!img.category && (
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent flex items-end p-4">
                    <span className="text-white font-medium uppercase tracking-wide text-sm">
                      {img.category}
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>
        );
      }

      case 'category-cards': {
        const categories = (props.categories as { name: string; image: string; link: string; description?: string }[]) || [
          { name: 'Breakfast', image: 'https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?w=400', link: '#' },
          { name: 'Lunch', image: 'https://images.unsplash.com/photo-1547592180-85f173990554?w=400', link: '#' },
          { name: 'Dinner', image: 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=400', link: '#' },
        ];
        const catColumns = (props.columns as number) || 3;
        const stacked = catColumns === 1;
        return (
          <div className={cn(
            stacked ? "flex flex-col gap-3 p-4" : "grid gap-3 sm:gap-4 p-4",
            catColumns === 2 && "grid-cols-2",
            catColumns === 3 && "grid-cols-2 md:grid-cols-3",
            catColumns === 4 && "grid-cols-2 md:grid-cols-4"
          )}>
            {stacked && categories.map((cat, i) => (
              <a key={i} href={cat.link} className="relative group overflow-hidden rounded-lg aspect-square">
                <img src={cat.image} alt={cat.name} className="w-full h-full object-cover transition-transform group-hover:scale-105" />
                <span className="absolute left-4 bottom-4 text-white text-sm font-medium uppercase tracking-[0.16em] break-words max-w-[85%]" style={{ fontFamily: 'var(--font-ui, sans-serif)' }}>
                  {cat.name}
                </span>
              </a>
            ))}
            {!stacked && categories.map((cat, i) => (
              <a 
                key={i} 
                href={cat.link}
                className="relative group overflow-hidden rounded-lg aspect-[4/3]"
              >
                <img
                  src={cat.image}
                  alt={cat.name}
                  className="w-full h-full object-cover transition-transform group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center text-center p-3">
                  <span className="text-white text-base sm:text-lg font-medium uppercase tracking-wider break-words max-w-full">
                    {cat.name}
                  </span>
                  {cat.description && (
                    <span className="text-white/80 text-xs mt-1 line-clamp-2">
                      {cat.description}
                    </span>
                  )}
                </div>
              </a>
            ))}
          </div>
        );
      }

      case 'blog-list': {
        const layout = (props.layout as string) || 'list';
        const posts = (props.posts as { title: string; excerpt: string; image: string; category: string; categories?: { name: string }[]; date: string }[]) || [];
        const square = props.imageShape === 'square';
        const fullExcerpt = (props.fullExcerpt as boolean) === true;
        return (
          <div className={cn(
            "p-4",
            layout === 'grid' && "grid grid-cols-1 sm:grid-cols-2 gap-6",
            layout === 'list' && "space-y-8"
          )}>
            {posts.map((post, i) => (
              <article key={i} className={cn(
                layout === 'list' && "flex flex-col sm:flex-row gap-6",
                layout === 'grid' && "space-y-3"
              )}>
                {(props.showImage as boolean) !== false && (
                  <img
                    src={post.image}
                    alt={post.title}
                    className={cn(
                      "object-cover rounded-lg",
                      layout === 'list' && (square ? "w-full aspect-square sm:w-48 sm:h-48 flex-shrink-0" : "w-full h-48 sm:w-48 sm:h-32 flex-shrink-0"),
                      layout === 'grid' && (square ? "w-full aspect-square" : "w-full aspect-video")
                    )}
                  />
                )}
                <div className="flex-1">
                  {(props.showCategory as boolean) !== false && (
                    <span className="text-xs uppercase tracking-wider text-muted-foreground">
                      {categoryNames(post)}
                    </span>
                  )}
                  <h3 className={cn(cardTitleSize(props, "text-xl"), "font-serif font-bold text-foreground mt-1")}>
                    {post.title}
                  </h3>
                  {(props.showExcerpt as boolean) !== false && (
                    <p
                      className={cn("mt-2", fullExcerpt ? "text-base leading-relaxed text-foreground" : "text-sm text-muted-foreground line-clamp-2")}
                      style={fullExcerpt ? FULL_EXCERPT_STYLE : undefined}
                    >
                      {post.excerpt}
                    </p>
                  )}
                  {(props.showDate as boolean) !== false && post.date && (
                    <span className="text-xs text-muted-foreground mt-2 block">
                      {post.date}
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
        );
      }

      case 'sidebar': {
        const sidebarLinks = (props.links as { label: string; link: string }[]) || [];
        const showAbout = (props.showAbout as boolean) ?? true;
        return (
          <aside className="p-4 space-y-6 bg-muted/30 rounded-lg">
            <div>
              <h4 className="font-semibold text-foreground uppercase tracking-wide text-sm mb-3">
                {props.title as string}
              </h4>
              <ul>
                {sidebarLinks.map((item, i) => (
                  <li key={i}>
                    <a href={item.link} className="flex min-h-11 items-center text-sm text-muted-foreground hover:text-foreground cursor-pointer">
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            {showAbout && (
              <div className="text-center">
                <div className="w-24 h-24 rounded-full bg-muted mx-auto mb-3 overflow-hidden">
                  {props.aboutImage ? (
                    <img src={props.aboutImage as string} alt={(props.aboutTitle as string) || 'About'} className="w-full h-full object-cover" />
                  ) : (
                    <User className="w-full h-full p-6 text-muted-foreground" />
                  )}
                </div>
                <h4 className="font-semibold text-foreground">{props.aboutTitle as string}</h4>
                <p className="text-sm text-muted-foreground mt-1">
                  {props.aboutText as string}
                </p>
              </div>
            )}
          </aside>
        );
      }

      case 'newsletter': {
        const nlTone = readableOn(props.backgroundColor as string);
        return (
          <div 
            className="p-6 sm:p-8 md:p-12 text-center"
            style={{ 
              backgroundColor: (props.backgroundColor as string) || 'hsl(var(--primary))' 
            }}
          >
            <div className="max-w-xl mx-auto">
              {(props.showImage as boolean) && props.image ? (
                <img
                  src={props.image as string}
                  alt=""
                  className="w-full max-w-xs aspect-[4/3] object-cover rounded-lg mx-auto mb-4"
                />
              ) : null}
              <h3 className={cn("text-2xl sm:text-3xl font-light", (props.showSubtitle as boolean) !== false ? "mb-2" : "mb-6")} style={{
                fontFamily: 'var(--font-heading, serif)',
                color: nlTone?.fg ?? 'hsl(var(--primary-foreground, var(--background)))',
              }}>
                {(props.title as string) || 'Sign up for email updates'}
              </h3>
              {(props.showSubtitle as boolean) !== false && (
                <p className="mb-6" style={{ color: nlTone?.soft ?? 'hsl(var(--primary-foreground, var(--background)) / 0.8)' }}>
                  {(props.subtitle as string) || 'Get the latest recipes delivered to your inbox'}
                </p>
              )}
              <div className="flex flex-col sm:flex-row gap-2 max-w-md mx-auto">
                <Input 
                  type="email" 
                  placeholder={(props.placeholder as string) || 'Enter your email'} 
                  className="flex-1"
                  style={{ backgroundColor: 'hsl(var(--background))' }}
                />
                <Button style={{ 
                  backgroundColor: 'hsl(var(--secondary))',
                  color: 'hsl(var(--secondary-foreground, var(--foreground)))',
                }}>
                  {(props.buttonText as string) || 'Sign Up'}
                </Button>
              </div>
            </div>
          </div>
        );
      }

      case 'contact-form':
        return (
          <div
            className="p-6 md:p-10"
            style={props.backgroundColor ? { backgroundColor: props.backgroundColor as string } : undefined}
          >
            <div className="max-w-xl mx-auto space-y-3">
              {!!props.title && (
                <h3 className="text-2xl font-bold text-center" style={{ fontFamily: 'var(--font-heading, serif)' }}>
                  {props.title as string}
                </h3>
              )}
              {props.subtitle ? (
                <p className="text-center text-muted-foreground">{props.subtitle as string}</p>
              ) : null}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <span className="block text-sm font-medium text-foreground">Your name</span>
                  <Input readOnly />
                </div>
                <div className="space-y-1">
                  <span className="block text-sm font-medium text-foreground">Your email</span>
                  <Input readOnly />
                </div>
              </div>
              {(props.showSubject as boolean) ?? true ? (
                <div className="space-y-1">
                  <span className="block text-sm font-medium text-foreground">Subject</span>
                  <Input readOnly />
                </div>
              ) : null}
              <div className="space-y-1">
                <span className="block text-sm font-medium text-foreground">Your message</span>
                <div className="flex min-h-[100px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
              </div>
              <Button type="button">{(props.buttonText as string) || 'Send message'}</Button>
            </div>
          </div>
        );

      case 'author-bio': {
        const authorLayout = (props.layout as string) || 'responsive';
        const authorImageSize = (props.imageSize as string) || 'md';
        const authorImageShape = (props.imageShape as string) || 'circle';
        const authorAlignment = (props.alignment as string) || 'left';
        const authorBgColor = (props.backgroundColor as string) || '#f5f5f5';
        const authorNameSize = (props.nameSize as string) || 'lg';
        const authorNameColor = (props.nameColor as string) || '#000000';
        const authorBioSize = (props.bioSize as string) || 'sm';
        const authorBioColor = (props.bioColor as string) || '#666666';
        const authorPadding = (props.padding as string) || 'md';
        const authorShowBorder = (props.showBorder as boolean) ?? false;
        const authorBorderColor = (props.borderColor as string) || '#e5e5e5';
        const authorSocialLinks = (props.socialLinks as { platform: string; url: string }[]) || [];
        
        const imageSizeClasses: Record<string, string> = {
          'sm': 'w-16 h-16',
          'md': 'w-20 h-20',
          'lg': 'w-28 h-28',
          'xl': 'w-36 h-36',
        };
        
        const imageShapeClasses: Record<string, string> = {
          'circle': 'rounded-full',
          'rounded': 'rounded-lg',
          'square': 'rounded-none',
        };
        
        const nameSizeClasses: Record<string, string> = {
          'sm': 'text-sm',
          'base': 'text-base',
          'lg': 'text-lg',
          'xl': 'text-xl',
          '2xl': 'text-2xl',
        };
        
        const bioSizeClasses: Record<string, string> = {
          'xs': 'text-xs',
          'sm': 'text-sm',
          'base': 'text-base',
          'lg': 'text-lg',
        };
        
        const paddingClasses: Record<string, string> = {
          'none': 'p-0',
          'sm': 'p-3',
          'md': 'p-6',
          'lg': 'p-8',
          'xl': 'p-12',
        };
        
        const alignmentClasses: Record<string, string> = {
          'left': 'text-left items-start',
          'center': 'text-center items-center',
          'right': 'text-right items-end',
        };
        
        const layoutClasses: Record<string, string> = {
          'horizontal': 'flex-row',
          'vertical': 'flex-col',
          'responsive': 'flex-col sm:flex-row',
        };
        
        const socialIcons: Record<string, string> = {
          'Twitter': 'M23 3a10.9 10.9 0 01-3.14 1.53 4.48 4.48 0 00-7.86 3v1A10.66 10.66 0 013 4s-4 9 5 13a11.64 11.64 0 01-7 2c9 5 20 0 20-11.5a4.5 4.5 0 00-.08-.83A7.72 7.72 0 0023 3z',
          'Facebook': 'M18 2h-3a5 5 0 00-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 011-1h3z',
          'Instagram': 'M16 11.37A4 4 0 1112.63 8 4 4 0 0116 11.37zm1.5-4.87h.01M7.5 2h9A5.5 5.5 0 0122 7.5v9a5.5 5.5 0 01-5.5 5.5h-9A5.5 5.5 0 012 16.5v-9A5.5 5.5 0 017.5 2z',
          'LinkedIn': 'M16 8a6 6 0 016 6v7h-4v-7a2 2 0 00-2-2 2 2 0 00-2 2v7h-4v-7a6 6 0 016-6zM2 9h4v12H2z M4 6a2 2 0 100-4 2 2 0 000 4z',
          'YouTube': 'M22.54 6.42a2.78 2.78 0 00-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 00-1.94 2A29 29 0 001 11.75a29 29 0 00.46 5.33A2.78 2.78 0 003.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 001.94-2 29 29 0 00.46-5.25 29 29 0 00-.46-5.33z M9.75 15.02l5.75-3.27-5.75-3.27v6.54z',
          'Pinterest': 'M8 12a4 4 0 014-4c2.21 0 4 1.79 4 4s-1.79 4-4 4a3.99 3.99 0 01-2.17-.64l-.83 3.14-1.33-5A3.98 3.98 0 018 12z M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z',
          'TikTok': 'M9 12a4 4 0 104 4V8a5 5 0 005 5',
          'Website': 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z',
        };
        
        return (
          <div 
            className={cn(
              'flex gap-4 rounded-lg',
              paddingClasses[authorPadding],
              layoutClasses[authorLayout],
              alignmentClasses[authorAlignment],
              authorShowBorder && 'border-2'
            )}
            style={{ 
              backgroundColor: authorBgColor,
              borderColor: authorShowBorder ? authorBorderColor : 'transparent',
            }}
          >
            {/* Author Image */}
            <div className={cn(
              imageSizeClasses[authorImageSize],
              imageShapeClasses[authorImageShape],
              'bg-muted overflow-hidden flex-shrink-0',
              authorLayout === 'vertical' && authorAlignment === 'center' && 'mx-auto',
              authorLayout === 'vertical' && authorAlignment === 'right' && 'ml-auto',
            )}>
              {props.image ? (
                <img 
                  src={props.image as string} 
                  alt={(props.name as string) || 'Author'} 
                  className="w-full h-full object-cover" 
                />
              ) : (
                <User className="w-full h-full p-4 text-muted-foreground" />
              )}
            </div>
            
            {/* Author Info */}
            <div className={cn(
              'flex-1',
              authorLayout === 'responsive' && 'mt-3 sm:mt-0'
            )}>
              <h4 
                className={cn(
                  nameSizeClasses[authorNameSize],
                  'font-bold mb-2'
                )}
                style={{ color: authorNameColor }}
              >
                {(props.name as string) || 'Author Name'}
              </h4>
              <p 
                className={cn(
                  bioSizeClasses[authorBioSize],
                  'leading-relaxed italic'
                )}
                style={{ color: authorBioColor }}
              >
                {(props.bio as string) || 'A passionate food blogger sharing delicious recipes and culinary adventures.'}
              </p>
              
              {/* Social Links */}
              {authorSocialLinks.length > 0 && (
                <div className={cn(
                  'flex gap-3 mt-4',
                  authorAlignment === 'center' && 'justify-center',
                  authorAlignment === 'right' && 'justify-end',
                )}>
                  {authorSocialLinks.filter((link) => !!link.url?.trim()).map((link, index) => (
                    <a
                      key={index}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 -m-1 hover:opacity-70 transition-opacity"
                      aria-label={link.platform}
                      onClick={(e) => e.preventDefault()}
                    >
                      <svg
                        className="w-5 h-5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        viewBox="0 0 24 24"
                        style={{ color: authorNameColor }}
                      >
                        <path d={socialIcons[link.platform] || socialIcons['Website']} />
                      </svg>
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      }

      case 'search-bar':
        return (
          <div className="p-4 max-w-md mx-auto">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder={(props.placeholder as string) || 'Search...'}
                className={cn(
                  "pl-10 h-11 text-base",
                  props.variant === 'rounded' && "rounded-full",
                  props.variant === 'boxed' && "rounded-none"
                )}
              />
            </div>
          </div>
        );

      case 'social-links': {
        const socialItems = (props.links as { platform: string; url: string }[]) || [];
        const socialSize = (props.size as string) || 'medium';
        const socialAlign = (props.alignment as string) || 'center';
        const iconSize = socialSize === 'small' ? 'h-4 w-4' : socialSize === 'large' ? 'h-6 w-6' : 'h-5 w-5';
        return (
          <div className={cn(
            "p-4 flex flex-wrap items-center gap-1",
            socialAlign === 'center' && 'justify-center',
            socialAlign === 'left' && 'justify-start',
            socialAlign === 'right' && 'justify-end'
          )}>
            {socialItems.map((item, i) => {
              return (
                <a
                  key={i}
                  href={item.url || '#'}
                  className="flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
                  aria-label={item.platform}
                  onClick={(e) => e.preventDefault()}
                >
                  <SocialIcon platform={item.platform} className={iconSize} />
                </a>
              );
            })}
          </div>
        );
      }

      case 'comments-section': {
        const commentTitle = (props.title as string) || 'Comments';
        const showAvatar = (props.showAvatar as boolean) ?? true;
        const commentItems = (props.comments as { author: string; timeAgo: string; content: string }[]) || [];
        return (
          <div className="p-4 space-y-4">
            <p className="text-xs text-muted-foreground border border-dashed rounded-md px-3 py-2">
              Sample comments for preview. On the live page visitors&apos; approved comments appear here, with a form to write one.
            </p>
            <h4 className="font-semibold text-foreground">{commentTitle}</h4>
            <div className="space-y-3">
              {commentItems.map((comment, i) => (
                <div key={i} className="flex gap-3 p-3 bg-muted/30 rounded-lg">
                  {showAvatar && (
                    <div className="w-8 h-8 rounded-full bg-muted flex-shrink-0 flex items-center justify-center">
                      <User className="h-4 w-4 text-muted-foreground" />
                    </div>
                  )}
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">{comment.author}</span>
                      <span className="text-xs text-muted-foreground">{comment.timeAgo}</span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      {comment.content}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      }

      case 'divider':
        return (
          <div className="py-4 px-8">
            <hr 
              className={cn(
                !props.color && "border-border",
                props.variant === 'dashed' && "border-dashed",
                props.variant === 'dotted' && "border-dotted",
                props.width === 'narrow' && "max-w-xs mx-auto",
                props.width === 'medium' && "max-w-md mx-auto"
              )}
              style={props.color ? { borderColor: props.color as string } : undefined}
            />
          </div>
        );

      case 'spacer':
        return (
          <div style={{ height: `${(props.height as number) ?? 40}px` }} />
        );

      case 'recipe-card': {
        const recipe = (props.recipe as RecipeItem) || {
          title: 'Delicious Recipe',
          excerpt: 'A wonderful recipe that everyone will love.',
          image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400',
          category: 'Main Course',
          prepTime: '15 min',
          cookTime: '30 min',
          servings: '4',
        };
        return (
          <article className="p-4 max-w-sm">
            <div className="rounded-lg overflow-hidden border" style={{
              backgroundColor: 'hsl(var(--background))',
              borderColor: 'hsl(var(--border, var(--foreground) / 0.1))',
            }}>
              <img
                src={recipe.image}
                alt={recipe.title}
                className="w-full aspect-[4/3] object-cover"
              />
              <div className="p-4 space-y-3">
                {(props.showCategory as boolean) !== false && recipe.category && (
                  <Badge className="text-xs uppercase" style={{
                    backgroundColor: 'hsl(var(--secondary))',
                    color: 'hsl(var(--secondary-foreground, var(--foreground)))',
                  }}>
                    {recipe.category}
                  </Badge>
                )}
                <h3 className="text-xl font-bold" style={{
                  fontFamily: 'var(--font-heading, serif)',
                  color: 'hsl(var(--foreground))',
                }}>
                  {recipe.title}
                </h3>
                {(props.showExcerpt as boolean) !== false && (
                  <p className="text-sm line-clamp-2" style={{ 
                    color: 'hsl(var(--foreground) / 0.7)',
                    fontFamily: 'var(--font-body, sans-serif)',
                  }}>
                    {recipe.excerpt}
                  </p>
                )}
                {(props.showMeta as boolean) !== false && (recipe.prepTime || recipe.cookTime || recipe.servings) && (
                  <div className="flex items-center gap-4 text-xs" style={{ color: 'hsl(var(--foreground) / 0.6)' }}>
                    {recipe.prepTime && (
                      <div className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {recipe.prepTime}
                      </div>
                    )}
                    {recipe.cookTime && (
                      <div className="flex items-center gap-1">
                        <Flame className="h-3 w-3" />
                        {recipe.cookTime}
                      </div>
                    )}
                    {recipe.servings && (
                      <div className="flex items-center gap-1">
                        <Users className="h-3 w-3" />
                        {recipe.servings}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </article>
        );
      }

      case 'recipe-grid': {
        const recipes = (props.recipes as RecipeItem[]) || [
          {
            title: 'Recipe One',
            excerpt: 'Delicious and easy to make.',
            image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400',
            category: 'Desserts',
          },
          {
            title: 'Recipe Two',
            excerpt: 'Perfect for any occasion.',
            image: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=400',
            category: 'Main Course',
          },
          {
            title: 'Recipe Three',
            excerpt: 'A family favorite.',
            image: 'https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=400',
            category: 'Appetizers',
          },
        ];
        const recipeColumns = (props.columns as number) || 3;
        const gridSquare = props.imageShape === 'square';
        const gridFullExcerpt = (props.fullExcerpt as boolean) === true;
        return (
          <div className={cn(
            "grid gap-4 sm:gap-6 p-4",
            recipeColumns === 2 && "grid-cols-1 sm:grid-cols-2",
            recipeColumns === 3 && "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
            recipeColumns === 4 && "grid-cols-2 md:grid-cols-4"
          )}>
            {recipes.map((rec, i) => (
              <article key={i} className="rounded-lg overflow-hidden bg-card border border-border">
                <img
                  src={rec.image}
                  alt={rec.title}
                  className={cn("w-full object-cover", gridSquare ? "aspect-square" : "aspect-[4/3]")}
                />
                <div className="p-4 space-y-2">
                  {(props.showCategory as boolean) !== false && categoryNames(rec) && (
                    <Badge variant="secondary" className="text-xs uppercase">
                      {categoryNames(rec)}
                    </Badge>
                  )}
                  <h3 className={cn(cardTitleSize(props, "text-lg"), "font-serif font-bold text-foreground break-words")}>
                    {rec.title}
                  </h3>
                  {(props.showExcerpt as boolean) !== false && (
                    <p
                      className={gridFullExcerpt ? "text-base leading-relaxed text-foreground" : "text-sm text-muted-foreground line-clamp-2"}
                      style={gridFullExcerpt ? FULL_EXCERPT_STYLE : undefined}
                    >
                      {rec.excerpt}
                    </p>
                  )}
                  {(props.showByline as boolean) === true && <CardByline rec={rec} />}
                  {(props.showMeta as boolean) === true && (rec.prepTime || rec.cookTime || rec.servings) && (
                    <div className="flex items-center gap-4 text-xs text-muted-foreground pt-1">
                      {rec.prepTime && (
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {rec.prepTime}
                        </span>
                      )}
                      {rec.cookTime && (
                        <span className="flex items-center gap-1">
                          <Flame className="h-3 w-3" />
                          {rec.cookTime}
                        </span>
                      )}
                      {rec.servings && (
                        <span className="flex items-center gap-1">
                          <Users className="h-3 w-3" />
                          {rec.servings}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        );
      }

      case 'popular-recipes': {
        const popularRecipes = (props.recipes as RecipeItem[]) || [
          { title: 'Chocolate Cake', image: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=100' },
          { title: 'Pasta Carbonara', image: 'https://images.unsplash.com/photo-1612874742237-6526221588e3?w=100' },
          { title: 'Greek Salad', image: 'https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?w=100' },
          { title: 'Chicken Soup', image: 'https://images.unsplash.com/photo-1547592166-23ac45744acd?w=100' },
          { title: 'Apple Pie', image: 'https://images.unsplash.com/photo-1535920527002-b35e96722eb9?w=100' },
        ];
        const maxItems = (props.maxItems as number) || 5;
        const showThumbnails = (props.showThumbnails as boolean) !== false;
        return (
          <aside className="p-4 bg-muted/30 rounded-lg">
            <h4 className="font-semibold text-foreground uppercase tracking-wide text-sm mb-4">
              {(props.title as string) || 'Popular Recipes'}
            </h4>
            <ul className="space-y-3">
              {popularRecipes.slice(0, maxItems).map((rec, i) => (
                <li key={i} className="flex items-center gap-3 group cursor-pointer">
                  {showThumbnails && (
                    <img
                      src={rec.image}
                      alt={rec.title}
                      className="w-12 h-12 rounded object-cover flex-shrink-0"
                    />
                  )}
                  <span className="text-sm text-muted-foreground group-hover:text-foreground transition-colors">
                    {rec.title}
                  </span>
                </li>
              ))}
            </ul>
          </aside>
        );
      }

      case 'footer': {
        const footerSocial = (props.socialLinks as { platform: string; url: string }[]) || [];
        const footerNav = (props.navItems as { label: string; link: string }[]) || [];
        const footerBg = (props.backgroundColor as string) || '';
        return (
          <footer
            className={cn("p-6 border-t border-border", !footerBg && "bg-card")}
            style={footerBg ? { backgroundColor: footerBg } : undefined}
          >
            {(props.showNavigation as boolean) === true && footerNav.length > 0 && (
              <nav className="flex flex-wrap items-center justify-center gap-x-5 mb-2">
                {footerNav.map((item, i) => (
                  <a key={i} href={item.link} className="inline-flex min-h-11 items-center text-base text-foreground hover:underline transition-colors">
                    {item.label}
                  </a>
                ))}
              </nav>
            )}
            {(props.showSocialLinks as boolean) !== false && footerSocial.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-1 mb-2">
                {footerSocial.map((item, i) => {
                  return (
                    <a key={i} href={item.url || '#'} aria-label={item.platform} onClick={(e) => e.preventDefault()} className="flex h-11 w-11 items-center justify-center">
                      <SocialIcon platform={item.platform} className="h-5 w-5 text-muted-foreground hover:text-foreground transition-colors" />
                    </a>
                  );
                })}
              </div>
            )}
            <p className="text-center text-sm text-muted-foreground">
              {props.copyrightText as string}
            </p>
          </footer>
        );
      }

      case 'announcement-bar':
        return (
          <div 
            className="py-1 px-4 text-center text-sm uppercase tracking-[0.16em]"
            style={{
              backgroundColor: (props.backgroundColor as string) || 'hsl(var(--primary))',
              color: (props.textColor as string) || 'hsl(var(--primary-foreground))',
              fontFamily: 'var(--font-ui, sans-serif)',
            }}
          >
            {(props.showIcon as boolean) === true && (
              <Megaphone className="inline-block h-4 w-4 mr-2 -mt-0.5" />
            )}
            <span className="mr-2">{props.text as string}</span>
            {!!props.linkText && (
              <a 
                href={(props.linkUrl as string) || '#'} 
                className="inline-block py-2 underline font-medium hover:opacity-80 transition-opacity"
              >
                {props.linkText as string}
              </a>
            )}
          </div>
        );

      case 'category-tags': {
        const tags = (props.tags as TagItem[]) || [
          { label: 'Breakfast', link: '#' },
          { label: 'Lunch', link: '#' },
          { label: 'Dinner', link: '#' },
          { label: 'Desserts', link: '#' },
          { label: 'Snacks', link: '#' },
        ];
        const tagAlignment = (props.alignment as string) || 'center';
        const tagStyle = (props.variant as string) || 'pills';
        const tagSpacing = (props.spacing as string) || 'normal';
        const tagFont = (props.font as string) || 'heading';
        const tagColor = props.color === 'accent' ? 'hsl(var(--accent))' : props.color === 'primary' ? 'hsl(var(--primary))' : 'hsl(var(--foreground))';
        const tagGap = tagSpacing === 'compact' ? 'gap-2' : tagSpacing === 'relaxed' ? 'gap-5' : 'gap-3';
        
        return (
          <div 
            className={cn(
              "py-4 sm:py-6 px-4 flex flex-wrap",
              tagGap,
              tagAlignment === 'center' && 'justify-center',
              tagAlignment === 'left' && 'justify-start',
              tagAlignment === 'right' && 'justify-end'
            )}
          >
            {tags.map((tag, i) => (
              <a
                key={i}
                href={tag.link}
                className={cn(
                  TAG_TEXT_SIZE[props.textSize as string] ?? "text-base",
                  "transition-colors inline-flex items-center min-h-[40px]",
                  (props.underlined as boolean) === true && "underline underline-offset-4",
                  tagStyle === 'pills' && "px-4 py-2 rounded-full bg-muted hover:bg-muted/80",
                  tagStyle === 'underline' && "hover:underline",
                  tagStyle === 'minimal' && "uppercase tracking-wide hover:text-primary"
                )}
                style={{
                  color: tagColor,
                  fontFamily: `var(--font-${tagFont === 'ui' || tagFont === 'body' ? tagFont : 'heading'}, ${tagFont === 'heading' ? 'serif' : 'sans-serif'})`,
                }}
              >
                {tag.label}
              </a>
            ))}
          </div>
        );
      }

      case 'recipe-list': {
        const recipeListRecipes = (props.recipes as RecipeItem[]) || [
          {
            title: 'Delicious Recipe',
            excerpt: 'This is a wonderful recipe that everyone will love. Perfect for any occasion!',
            image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400',
            category: 'Main Dishes',
            date: '2026-01-18',
          },
          {
            title: 'Quick & Easy Meal',
            excerpt: 'A fast and simple recipe for busy weeknights. Ready in 30 minutes!',
            image: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400',
            category: 'Quick Meals',
            date: '2026-01-17',
          },
        ];
        const recipeLayout = (props.layout as string) || 'list';
        const showRecipeImage = (props.showImage as boolean) !== false;
        const showRecipeExcerpt = (props.showExcerpt as boolean) !== false;
        const showRecipeCategory = (props.showCategory as boolean) !== false;
        const showRecipeDate = (props.showDate as boolean) === true;
        const imagePos = (props.imagePosition as string) || 'left';
        const listSquare = props.imageShape === 'square';

        return (
          <div className="space-y-8 p-4">
            {recipeListRecipes.map((recipe, i) => (
              <article 
                key={i}
                className={cn(
                  "flex gap-6",
                  recipeLayout === 'list' && imagePos === 'left' && "flex-col sm:flex-row",
                  recipeLayout === 'grid' && "flex-col",
                  imagePos === 'top' && "flex-col"
                )}
              >
                {showRecipeImage && (
                  <div className={cn(
                    "flex-shrink-0 overflow-hidden rounded-lg",
                    recipeLayout === 'list' && imagePos === 'left' && (listSquare ? "w-full aspect-square sm:w-48 sm:h-48" : "w-full h-56 sm:w-48 sm:h-48"),
                    imagePos === 'top' && (listSquare ? "w-full aspect-square" : "w-full aspect-[4/3]")
                  )}>
                    <img
                      src={recipe.image}
                      alt={recipe.title}
                      className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                )}
                <div className="flex-1 space-y-2">
                  {showRecipeCategory && (
                    <span
                      className="block text-xs uppercase tracking-[0.12em] text-foreground"
                      style={{ fontFamily: 'var(--font-ui, sans-serif)' }}
                    >
                      {categoryNames(recipe)}
                    </span>
                  )}
                  <h3 
                    className={cn(cardTitleSize(props, "text-xl sm:text-2xl"), "font-bold hover:text-primary transition-colors cursor-pointer break-words")}
                    style={{
                      fontFamily: 'var(--font-heading, serif)',
                      color: 'hsl(var(--foreground))',
                    }}
                  >
                    {recipe.title}
                  </h3>
                  {showRecipeExcerpt && (
                    <p className="text-muted-foreground leading-relaxed">
                      {recipe.excerpt}
                    </p>
                  )}
                  {(props.showByline as boolean) === true ? (
                    <CardByline rec={recipe} showDate={showRecipeDate} />
                  ) : (
                    showRecipeDate && recipe.date && (
                      <span className="block text-xs text-muted-foreground">
                        {recipe.date}
                      </span>
                    )
                  )}
                  <a 
                    href="#" 
                    className="inline-flex items-center min-h-[44px] text-sm font-medium hover:underline"
                    style={{ color: 'hsl(var(--primary))' }}
                  >
                    View recipe
                  </a>
                </div>
              </article>
            ))}
          </div>
        );
      }

      case 'pagination': {
        const currentPage = (props.currentPage as number) || 1;
        const totalPages = (props.totalPages as number) || 10;
        const paginationStyle = (props.variant as string) || 'numbers';
        const showPageNums = (props.showPageNumbers as boolean) !== false;
        const maxVisible = (props.maxVisiblePages as number) || 5;

        const renderPageNumbers = () => {
          const pages = [];
          const startPage = Math.max(1, currentPage - Math.floor(maxVisible / 2));
          const endPage = Math.min(totalPages, startPage + maxVisible - 1);

          if (startPage > 1) {
            pages.push(
              <button key="1" className="min-w-[44px] min-h-[44px] px-3 rounded hover:bg-muted">1</button>
            );
            if (startPage > 2) {
              pages.push(<span key="dots1" className="px-2">…</span>);
            }
          }

          for (let i = startPage; i <= endPage; i++) {
            pages.push(
              <button
                key={i}
                className={cn(
                  "min-w-[44px] min-h-[44px] px-3 rounded",
                  i === currentPage 
                    ? "underline underline-offset-4 font-medium" 
                    : "hover:bg-muted"
                )}
              >
                {i}
              </button>
            );
          }

          if (endPage < totalPages) {
            if (endPage < totalPages - 1) {
              pages.push(<span key="dots2" className="px-2">…</span>);
            }
            pages.push(
              <button key={totalPages} className="min-w-[44px] min-h-[44px] px-3 rounded hover:bg-muted">
                {totalPages}
              </button>
            );
          }

          return pages;
        };

        return (
          <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-2 py-6 sm:py-8 px-2">
            {paginationStyle !== 'load-more' && currentPage > 1 && (
              <button className="min-h-[44px] px-3 sm:px-4 rounded hover:bg-muted">
                Previous
              </button>
            )}
            {paginationStyle === 'numbers' && showPageNums && renderPageNumbers()}
            {paginationStyle === 'load-more' ? (
              <Button variant="outline">Load More</Button>
            ) : (
              <button className="min-h-[44px] px-3 sm:px-4 rounded hover:bg-muted disabled:opacity-50" disabled={currentPage === totalPages}>
                Next Page
              </button>
            )}
          </div>
        );
      }

      case 'two-column-layout': {
        const leftWidth = (props.leftWidth as number) || 70;
        const rightWidth = 100 - leftWidth;
        const gap = (props.gap as number) ?? 40;
        const leftContent = (props.leftContent as BlogComponent[]) || [];
        const rightContent = (props.rightContent as BlogComponent[]) || [];
        const reverseOnMobile = (props.reverseOnMobile as boolean) === true;
        const columnDirection = reverseOnMobile ? "flex-col-reverse lg:flex-row" : "flex-col lg:flex-row";
        
        // If no callbacks provided (preview mode), render nested components directly
        if (!component.onSelect || !component.onDelete) {
          return (
            <div 
              className={cn("flex gap-y-6 lg:gap-y-0", columnDirection)}
              style={{ columnGap: `${gap}px` }}
            >
              {/* Left Column */}
              <div style={{ flex: `0 1 calc(${leftWidth}% - ${((gap * leftWidth) / 100).toFixed(2)}px)` }} className="w-full min-w-0 lg:w-auto">
                {leftContent.length === 0 ? (
                  <div className="p-6 border-2 border-dashed rounded-lg text-center text-muted-foreground">
                    <p className="font-medium mb-2">Main Content Area ({leftWidth}%)</p>
                    <p className="text-sm">Drag components here</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {leftContent.map((nestedComponent) => (
                      <ComponentPreview 
                        key={nestedComponent.id} 
                        component={nestedComponent} 
                        isSelected={false} 
                        dataContext={dataContext}
                      />
                    ))}
                  </div>
                )}
              </div>
              
              {/* Right Column */}
              <div style={{ flex: `0 1 calc(${rightWidth}% - ${((gap * rightWidth) / 100).toFixed(2)}px)` }} className="w-full min-w-0 lg:w-auto">
                {rightContent.length === 0 ? (
                  <div className="p-6 border-2 border-dashed rounded-lg text-center text-muted-foreground">
                    <p className="font-medium mb-2">Sidebar ({rightWidth}%)</p>
                    <p className="text-sm">Drag widgets here</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {rightContent.map((nestedComponent) => (
                      <ComponentPreview 
                        key={nestedComponent.id} 
                        component={nestedComponent} 
                        isSelected={false} 
                        dataContext={dataContext}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        }
        
        // Builder mode with drag-and-drop
        return (
          <div 
            className={cn("flex gap-y-6 lg:gap-y-0", columnDirection)}
            style={{ columnGap: `${gap}px` }}
          >
            <NestedDropZone
              id={`${component.id}-left`}
              components={leftContent}
              selectedId={component.selectedId || null}
              onSelect={component.onSelect}
              onDelete={component.onDelete}
              label={`Main Content (${leftWidth}%)`}
              width={leftWidth}
              gap={gap}
              dataContext={dataContext}
            />
            <NestedDropZone
              id={`${component.id}-right`}
              components={rightContent}
              selectedId={component.selectedId || null}
              onSelect={component.onSelect}
              onDelete={component.onDelete}
              label={`Sidebar (${rightWidth}%)`}
              width={rightWidth}
              gap={gap}
              dataContext={dataContext}
            />
          </div>
        );
      }

      case 'post-meta': {
        const showCat = (props.showCategory as boolean) ?? true;
        const showAuthor = (props.showAuthor as boolean) ?? true;
        const showDate = (props.showDate as boolean) ?? true;
        const metaCategories = (props.categories as { name: string; link?: string }[] | undefined)
          ?? (props.category ? [{ name: props.category as string }] : []);
        const hasAuthor = showAuthor && !!props.author;
        const hasDate = showDate && !!props.date;
        return (
          <div className="px-4 py-3 space-y-2">
            {showCat && metaCategories.length > 0 && (
              <p className="text-xs uppercase tracking-widest font-medium" style={{ color: 'hsl(var(--primary))' }}>
                {metaCategories.map((cat, i) => (
                  <span key={i}>
                    {i > 0 && ', '}
                    {cat.name}
                  </span>
                ))}
              </p>
            )}
            {(hasAuthor || hasDate) && (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs uppercase tracking-wide text-muted-foreground">
                {hasAuthor && (
                  <span className="flex items-center gap-1.5">
                    <User className="h-4 w-4" />
                    {`${(props.authorPrefix as string) || 'Written by'} `}
                    <span className="font-medium text-foreground">{props.author as string}</span>
                  </span>
                )}
                {hasAuthor && hasDate && <span>·</span>}
                {hasDate && (
                  <span className="flex items-center gap-1.5">
                    <Calendar className="h-4 w-4" />
                    {props.date as string}
                  </span>
                )}
              </div>
            )}
          </div>
        );
      }

      case 'like-button':
        return (
          <div className="px-4 py-2">
            <span className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border px-4 text-sm font-medium text-foreground">
              <Heart className="h-4 w-4" aria-hidden="true" />
              {(props.label as string) || 'Like'}
              <span className="tabular-nums">12</span>
            </span>
          </div>
        );

      case 'share-buttons':
        return (
          <ShareButtons
            labels={{
              title: (props.title as string) || 'Share this:',
              x: 'Share on X',
              facebook: 'Share on Facebook',
              copy: 'Copy link',
              copied: 'Link copied',
              share: 'Share',
            }}
            showX={(props.showX as boolean) !== false}
            showFacebook={(props.showFacebook as boolean) !== false}
            showCopy={(props.showCopy as boolean) !== false}
            showNative={(props.showNative as boolean) !== false}
          />
        );

      case 'page-header': {
        const phAlign = (props.align as string) || 'left';
        const phSize = (props.size as string) || '2xl';
        const phSizeClass: Record<string, string> = {
          lg: 'text-2xl',
          xl: 'text-2xl sm:text-3xl',
          '2xl': 'text-3xl sm:text-4xl',
          '3xl': 'text-4xl sm:text-5xl',
        };
        return (
          <div className={cn(
            "px-4 py-10",
            phAlign === 'center' && 'text-center',
            phAlign === 'right' && 'text-right'
          )}>
            <h1
              className={cn("font-bold break-words", phSizeClass[phSize] || 'text-4xl')}
              style={{ fontFamily: 'var(--font-heading, serif)', color: 'hsl(var(--foreground))' }}
            >
              {(props.title as string) || 'Page Title'}
            </h1>
            {props.description && (
              <p className="mt-3 text-lg text-muted-foreground max-w-2xl" style={{
                marginLeft: phAlign === 'center' || phAlign === 'right' ? 'auto' : undefined,
                marginRight: phAlign === 'center' ? 'auto' : undefined,
              }}>
                {props.description as string}
              </p>
            )}
          </div>
        );
      }

      case 'ingredients-list': {
        const ingItems = (props.items as { text: string }[]) || [];
        const ingColumns = (props.columns as number) || 1;
        return (
          <div className="px-4 py-6">
            {props.title && (
              <h3 className="text-xl font-bold mb-4" style={{
                fontFamily: 'var(--font-heading, serif)',
                color: 'hsl(var(--foreground))',
              }}>
                {props.title as string}
              </h3>
            )}
            <ul className={cn(
              "space-y-2",
              ingColumns === 2 && "sm:grid sm:grid-cols-2 sm:gap-x-8 sm:space-y-0 sm:gap-y-2"
            )}>
              {ingItems.map((item, i) => (
                <li key={i} className="flex items-start gap-3 text-sm">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: 'hsl(var(--primary))' }} />
                  <span style={{ color: 'hsl(var(--foreground) / 0.85)' }}>{item.text}</span>
                </li>
              ))}
            </ul>
          </div>
        );
      }

      case 'recipe-details':
        return (
          <RecipeDetails
            recipe={props.recipe as Recipe | undefined}
            ingredientsTitle={props.ingredientsTitle as string}
            stepsTitle={props.stepsTitle as string}
            notesTitle={props.notesTitle as string}
            showTimes={props.showTimes !== false}
          />
        );

      default:
        return (
          <div className="p-4 text-center text-muted-foreground">
            Unknown component type: {type}
          </div>
        );
    }
  };

  const block = (
    <StyledBlock style={props.style as StyleProps | undefined}>
      {renderComponent()}
    </StyledBlock>
  );

  return (
    <div className={cn(
      "relative group",
      isSelected && "ring-2 ring-primary ring-offset-2 ring-offset-background rounded-lg"
    )}>
      {sharedInfo ? (
        // Linked block: violet frame + badge, so it is obvious that edits reach other pages.
        <div className={cn("rounded-lg border-2", SHARED_RING)}>
          <SharedBadge info={sharedInfo} />
          {block}
        </div>
      ) : (
        block
      )}
    </div>
  );
};
