import { SHARED_RING, SharedBadge, useSharedInfo } from "./sharedBlocks";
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
import { blockAttrs } from "@style";
import { HeaderPreview } from "./HeaderPreview";
import { SocialIcon } from "./SocialIcon";
import { useSiteStrings } from "./siteStrings";
import { RecipeDetails } from "./RecipeDetails";
import type { Recipe } from "@/lib/recipe";
import { mergeWithDefaults, applyBinding, type DataContext } from "./schema";
import { Youtube, Linkedin, Link2, Megaphone, Calendar } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Image as ImageIcon } from "lucide-react";
import { safeHref, socialHref } from "@/lib/links";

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

/** "Written by X · date" line under a card title, as on the public page. */
const CardByline = ({ rec, showDate = true }: { rec: RecipeItem; showDate?: boolean }) => {
  const date = showDate ? rec.date : "";
  const strings = useSiteStrings();
  if (!rec.author && !date) return null;
  return (
    <p data-bf-part="meta" className="text-xs uppercase tracking-wide text-muted-foreground">
      {rec.author && `${rec.authorPrefix || strings.writtenBy} ${rec.author}`}
      {rec.author && date ? " · " : ""}
      {date}
    </p>
  );
};
/** Prep time, cook time and servings of a recipe card. */
const CardMeta = ({ rec }: { rec: RecipeItem }) => {
  if (!rec.prepTime && !rec.cookTime && !rec.servings) return null;
  return (
    <div data-bf-part="meta" className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground pt-1">
      {rec.prepTime && (<span className="flex items-center gap-1"><Clock className="h-3 w-3" />{rec.prepTime}</span>)}
      {rec.cookTime && (<span className="flex items-center gap-1"><Flame className="h-3 w-3" />{rec.cookTime}</span>)}
      {rec.servings && (<span className="flex items-center gap-1"><Users className="h-3 w-3" />{rec.servings}</span>)}
    </div>
  );
};
type TagItem = { label: string; link: string };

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
  const strings = useSiteStrings();
  const { type } = component;
  const sharedInfo = useSharedInfo(component.sharedId);
  // Merge stored props over schema defaults so every field has a value and
  // previously "ignored" props are honored consistently.
  const merged = mergeWithDefaults(type, component.props);
  // Apply data binding when a sample/data context is available (template preview).
  const props = applyBinding({ id: component.id, type, props: merged }, dataContext);

  const root = blockAttrs(type, component.id);

  const renderComponent = () => {
    switch (type) {
      case 'header':
        return <HeaderPreview props={props} root={root} />;

      case 'hero': {
        const heroAlign = (props.alignment as string) || 'center';
        const heroAlignClass = heroAlign === 'left' ? 'text-left' : heroAlign === 'right' ? 'text-right' : 'text-center';
        const heroBlockAlign = heroAlign === 'left' ? '' : heroAlign === 'right' ? 'ml-auto' : 'mx-auto';
        return (
          <div 
            {...root}
                        className={cn("relative py-12 px-4 md:py-16 bg-background bg-gradient-to-b from-primary/10 to-background", heroAlignClass)}
                    >
            {!!props.backgroundImage && (
              <>
                <img src={props.backgroundImage as string} alt="" className="absolute inset-0 h-full w-full object-cover" />
                <div className="absolute inset-0 bg-background" style={{ opacity: (props.overlayOpacity as number) ?? 0.6 }} />
              </>
            )}
            <div className="relative z-10">
              <h1 data-bf-part="title" className="text-3xl md:text-4xl font-bold font-heading text-foreground mb-4 break-words">
                {(props.title as string) || strings.heroTitle}
              </h1>
              <p data-bf-part="text" className={cn("text-base md:text-lg max-w-2xl text-foreground/70", heroBlockAlign)}>
                {(props.subtitle as string) || strings.heroSubtitle}
              </p>
              {(props.showSearch as boolean) !== false && (
                <div className={cn("mt-6 max-w-md", heroBlockAlign)}>
                  <div className={cn(props.searchButtonText ? "flex items-stretch gap-2" : "")}>
                    <div className={cn("relative", !!props.searchButtonText && "min-w-0 flex-1")}>
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input data-bf-part="input" placeholder={(props.searchPlaceholder as string) || "Search..."} className="pl-10 h-11 text-base" />
                    </div>
                    {!!props.searchButtonText && (
                      <button
                        data-bf-part="button"
                        type="button"
                        className="inline-flex h-11 flex-shrink-0 items-center justify-center px-4 text-sm font-medium font-ui uppercase tracking-wide bg-primary text-primary-foreground"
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
          <nav {...root} className={cn(
            "flex gap-x-5 gap-y-0 px-4 py-1 border-b border-border",
            navVertical ? "flex-col" : "flex-wrap",
            props.alignment === 'center' && "justify-center items-center",
            props.alignment === 'right' && "justify-end items-end"
          )}>
            {navItems.map((item, i) => (
              <a 
                key={i} 
                href={item.link}
                data-bf-part="link"
                className="inline-flex min-h-11 items-center text-sm font-medium uppercase tracking-wide transition-colors text-foreground/70 font-body"
              >
                {item.label}
              </a>
            ))}
          </nav>
        );
      }

      case 'text-block': {
        
        
        return (
          <div {...root} className="p-4">
            <div data-bf-part="text" className="prose bf-prose max-w-none">
              <div
                dangerouslySetInnerHTML={{
                  __html: DOMPurify.sanitize((props.content as string) || '<p>Start writing your content here...</p>')
                }}
              />
            </div>
          </div>
        );
      }

      case 'image-block':
        return (
          <figure {...root} className={cn(
            "p-4",
            (props.fullWidthOnMobile as boolean) === true && "max-sm:px-0",
            props.alignment === 'center' && "text-center",
            props.alignment === 'right' && "text-right"
          )}>
            {props.src ? (
              <img
                            data-bf-part="image"
                            src={props.src as string}
                alt={(props.alt as string) || (props.caption as string) || ''}
                className={cn(
                  "h-auto inline-block w-full",
                  (props.fullWidthOnMobile as boolean) === true ? "sm:rounded-lg" : "rounded-lg",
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
              <figcaption data-bf-part="meta" className={cn("mt-2 text-sm text-muted-foreground", (props.fullWidthOnMobile as boolean) === true && "max-sm:px-4")}>
                {props.caption as string}
              </figcaption>
            )}
          </figure>
        );

      case 'image-gallery': {
        const galleryImages = (props.images as { src: string; alt: string; category: string }[]) || [];
        const columns = (props.columns as number) || 4;
        return (
          <div {...root} className={cn(
                        "grid gap-4 p-4",
            columns === 2 && "grid-cols-2",
            columns === 3 && "grid-cols-2 md:grid-cols-3",
            columns === 4 && "grid-cols-2 md:grid-cols-4"
          )}>
            {galleryImages.map((img, i) => (
              <div key={i} data-bf-part="image" className="relative group overflow-hidden rounded-lg aspect-square">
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
                    <span data-bf-part="meta" className="text-white font-medium uppercase tracking-wide text-sm">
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
          <div {...root} className={cn(
                        stacked ? "flex flex-col gap-3 p-4" : "grid gap-3 sm:gap-4 p-4",
            catColumns === 2 && "grid-cols-2",
            catColumns === 3 && "grid-cols-2 md:grid-cols-3",
            catColumns === 4 && "grid-cols-2 md:grid-cols-4"
          )}>
            {stacked && categories.map((cat, i) => (
              <a key={i} data-bf-part="card" href={cat.link} className="relative group overflow-hidden rounded-lg aspect-square">
                <img src={cat.image} alt={cat.name} className="w-full h-full object-cover transition-transform group-hover:scale-105" />
                <span data-bf-part="title" className="absolute left-4 bottom-4 text-white text-sm font-medium font-ui uppercase tracking-[0.16em] break-words max-w-[85%]">
                  {cat.name}
                </span>
              </a>
            ))}
            {!stacked && categories.map((cat, i) => (
              <a
                key={i}
                data-bf-part="card"
                href={cat.link}
                className="relative group overflow-hidden rounded-lg aspect-[4/3]"
              >
                <img
                  src={cat.image}
                  alt={cat.name}
                  className="w-full h-full object-cover transition-transform group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center text-center p-3">
                  <span data-bf-part="title" className="text-white text-base sm:text-lg font-medium uppercase tracking-wider break-words max-w-full">
                    {cat.name}
                  </span>
                  {cat.description && (
                    <span data-bf-part="text" className="text-white/80 text-xs mt-1 line-clamp-2">
                      {cat.description}
                    </span>
                  )}
                </div>
              </a>
            ))}
          </div>
        );
      }

      case 'sidebar': {
        const sidebarLinks = (props.links as { label: string; link: string }[]) || [];
        const showAbout = (props.showAbout as boolean) ?? true;
        return (
          <aside {...root} className="p-4 space-y-6 bg-muted/30 rounded-lg">
            <div>
              <h4 data-bf-part="title" className="font-semibold text-foreground uppercase tracking-wide text-sm mb-3">
                {props.title as string}
              </h4>
              <ul>
                {sidebarLinks.map((item, i) => (
                  <li key={i}>
                    <a data-bf-part="link" href={item.link} className="flex min-h-11 items-center text-sm text-muted-foreground hover:text-foreground cursor-pointer">
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            {showAbout && (
              <div className="text-center">
                <div data-bf-part="image" className="w-24 h-24 rounded-full bg-muted mx-auto mb-3 overflow-hidden">
                  {props.aboutImage ? (
                    <img src={props.aboutImage as string} alt={(props.aboutTitle as string) || 'About'} className="w-full h-full object-cover" />
                  ) : (
                    <User className="w-full h-full p-6 text-muted-foreground" />
                  )}
                </div>
                <h4 data-bf-part="title" className="font-semibold text-foreground">{props.aboutTitle as string}</h4>
                <p data-bf-part="text" className="text-sm text-muted-foreground mt-1">
                                    {props.aboutText as string}
                </p>
              </div>
            )}
          </aside>
        );
      }

      case 'newsletter': {
        
        return (
          <div {...root} className="p-6 sm:p-8 md:p-12 text-center bg-primary text-primary-foreground">
            <div className="max-w-xl mx-auto">
              {(props.showImage as boolean) && props.image ? (
                <img data-bf-part="image" src={props.image as string} alt="" className="w-full max-w-xs aspect-[4/3] object-cover rounded-lg mx-auto mb-4"
                />
              ) : null}
              <h3 data-bf-part="title" className={cn("text-2xl sm:text-3xl font-light font-heading", (props.showSubtitle as boolean) !== false ? "mb-2" : "mb-6")}>
                {(props.title as string) || strings.newsletterTitle}
              </h3>
              {(props.showSubtitle as boolean) !== false && (
                <p data-bf-part="text" className="mb-6 text-primary-foreground/80">
                  {(props.subtitle as string) || strings.newsletterSubtitle}
                </p>
              )}
              <div className="flex flex-col sm:flex-row gap-2 max-w-md mx-auto">
                <Input data-bf-part="input" type="email" placeholder={(props.placeholder as string) || strings.newsletterPlaceholder} className="flex-1 bg-background text-foreground" />
                <Button data-bf-part="button" variant="secondary" type="button">
                  {(props.buttonText as string) || strings.newsletterButton}
                </Button>
              </div>
              <p data-bf-part="meta" className="mt-2 text-xs opacity-70">{strings.newsletterConsent}</p>
            </div>
          </div>
        );
      }

      case 'contact-form':
        return (
          <div {...root} className="p-6 md:p-10">
            <div className="max-w-xl mx-auto space-y-3">
              <h3 data-bf-part="title" className="text-2xl font-bold font-heading text-center">
                {(props.title as string) || strings.contactFormTitle}
              </h3>
              <p data-bf-part="text" className="text-center text-muted-foreground">{(props.subtitle as string) || strings.contactFormSubtitle}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <span data-bf-part="meta" className="block text-sm font-medium text-foreground">{strings.contactName}</span>
                  <Input data-bf-part="input" readOnly />
                </div>
                <div className="space-y-1">
                  <span data-bf-part="meta" className="block text-sm font-medium text-foreground">{strings.contactEmail}</span>
                  <Input data-bf-part="input" readOnly />
                </div>
              </div>
              {(props.showSubject as boolean) ?? true ? (
                <div className="space-y-1">
                  <span data-bf-part="meta" className="block text-sm font-medium text-foreground">{strings.contactSubject}</span>
                  <Input data-bf-part="input" readOnly />
                </div>
              ) : null}
              <div className="space-y-1">
                <span data-bf-part="meta" className="block text-sm font-medium text-foreground">{strings.contactMessage}</span>
                <div data-bf-part="input" className="flex min-h-[100px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
              </div>
              <Button data-bf-part="button" type="button">{(props.buttonText as string) || strings.contactSend}</Button>
              <p data-bf-part="meta" className="text-xs text-muted-foreground">{strings.contactConsent}</p>
            </div>
          </div>
        );

      case 'author-bio': {
        const authorLayout = (props.layout as string) || 'responsive';
        const authorImageSize = (props.imageSize as string) || 'md';
        const authorImageShape = (props.imageShape as string) || 'circle';
        const authorAlignment = (props.alignment as string) || 'left';
        
        
        
        
        
        
        
        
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
        
        
        return (
          <div
            {...root}
            className={cn('flex gap-4 rounded-lg p-6 bg-muted', layoutClasses[authorLayout], alignmentClasses[authorAlignment])}
          >
            {/* Author Image */}
            <div data-bf-part="image" className={cn(
                            imageSizeClasses[authorImageSize],
                            imageShapeClasses[authorImageShape],
                            'bg-card overflow-hidden flex-shrink-0',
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
              <h4 data-bf-part="title" className="text-lg font-bold mb-2 text-foreground">
                {(props.name as string) || 'Author Name'}
              </h4>
              <p data-bf-part="text" className="text-sm leading-relaxed italic text-muted-foreground">
                {(props.bio as string) || 'A passionate food blogger sharing delicious recipes and culinary adventures.'}
              </p>
              
              {/* Social Links */}
              {authorSocialLinks.length > 0 && (
                <div className={cn(
                  'flex gap-3 mt-4',
                  authorAlignment === 'center' && 'justify-center',
                  authorAlignment === 'right' && 'justify-end',
                )}>
                  {authorSocialLinks.filter((link) => !!socialHref(link.url)).map((link, index) => (
                    <a
                      key={index}
                      href={socialHref(link.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 -m-1 hover:opacity-70 transition-opacity text-foreground"
                      aria-label={link.platform}
                      onClick={(e) => e.preventDefault()}
                    >
                      <SocialIcon data-bf-part="icon" platform={link.platform} className="w-5 h-5" />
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
          <div {...root} className="p-4 max-w-md mx-auto">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input data-bf-part="input" placeholder={(props.placeholder as string) || 'Search...'} className="pl-10 h-11 text-base" />
            </div>
          </div>
        );

      case 'social-links': {
        const socialItems = (props.links as { platform: string; url: string }[]) || [];
        
        const socialAlign = (props.alignment as string) || 'center';
        
        return (
          <div {...root} className={cn(
                        "p-4 flex flex-wrap items-center gap-1",
            socialAlign === 'center' && 'justify-center',
            socialAlign === 'left' && 'justify-start',
            socialAlign === 'right' && 'justify-end'
          )}>
            {socialItems.filter((item) => socialHref(item.url)).map((item, i) => {
              return (
                <a
                  key={i}
                  href={socialHref(item.url)}
                  className="flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
                  aria-label={item.platform}
                  onClick={(e) => e.preventDefault()}
                >
                  <SocialIcon data-bf-part="icon" platform={item.platform} className="h-5 w-5" />
                </a>
              );
            })}
          </div>
        );
      }

      case 'comments-section': {
        const commentTitle = (props.title as string) || strings.comments;
        const commentItems = (props.comments as { author: string; timeAgo: string; content: string }[]) || [];
        return (
          <div {...root} className="p-4 space-y-6">
            <p className="text-xs text-muted-foreground border border-dashed rounded-md px-3 py-2">
              Sample comments for preview. On the live page visitors&apos; approved comments appear here.
            </p>
            <h4 data-bf-part="title" className="font-semibold text-foreground">{commentTitle}</h4>
            <div className="space-y-3">
              {commentItems.map((comment, i) => (
                <div key={i} data-bf-part="card" className="flex gap-3 p-3 bg-muted/30 rounded-lg">
                  <div className="w-8 h-8 rounded-full bg-muted flex-shrink-0 flex items-center justify-center">
                    <User className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span data-bf-part="meta" className="text-sm font-medium">{comment.author}</span>
                      <span data-bf-part="meta" className="text-xs text-muted-foreground">{comment.timeAgo}</span>
                    </div>
                    <p data-bf-part="text" className="text-sm text-muted-foreground mt-1">{comment.content}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="space-y-3 border-t border-border pt-4">
              <Input data-bf-part="input" readOnly />
              <Button data-bf-part="button" type="button">{strings.postComment}</Button>
            </div>
          </div>
        );
      }

      case 'divider':
        return (
          <div {...root} className="py-4 px-8">
            <hr
                            data-bf-part="line"
                            className={cn(
                                "border-border",
                props.variant === 'dashed' && "border-dashed",
                props.variant === 'dotted' && "border-dotted",
                props.width === 'narrow' && "max-w-xs mx-auto",
                props.width === 'medium' && "max-w-md mx-auto"
              )}
              
            />
          </div>
        );

      case 'spacer':
        return (
          <div {...root} style={{ height: `${(props.height as number) ?? 40}px` }} />
        );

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
          <div {...root} className={cn(
                        "grid gap-4 sm:gap-6 p-4",
            recipeColumns === 1 && "grid-cols-1 max-w-sm",
            recipeColumns === 2 && "grid-cols-1 sm:grid-cols-2",
            recipeColumns === 3 && "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
            recipeColumns === 4 && "grid-cols-2 md:grid-cols-4"
          )}>
            {recipes.map((rec, i) => (
              <article key={i} data-bf-part="card" className="rounded-lg overflow-hidden bg-card border border-border">
                {(props.showImage as boolean) !== false && (
                  <img
                    src={rec.image}
                    alt={rec.title}
                    className={cn("w-full object-cover", gridSquare ? "aspect-square" : "aspect-[4/3]")}
                  />
                )}
                <div className="p-4 space-y-2">
                  {(props.showCategory as boolean) !== false && categoryNames(rec) && (
                    <Badge data-bf-part="chip" variant="secondary" className="text-xs uppercase">
                      {categoryNames(rec)}
                    </Badge>
                  )}
                  <h3 data-bf-part="title" className="text-lg font-heading font-bold text-foreground break-words">
                    {rec.title}
                  </h3>
                  {(props.showExcerpt as boolean) !== false && (
                    <p data-bf-part="text" className={gridFullExcerpt ? "text-base leading-relaxed text-foreground font-body" : "text-sm text-muted-foreground line-clamp-2"}>
                      {rec.excerpt}
                    </p>
                  )}
                  {(props.showByline as boolean) === true
                    ? <CardByline rec={rec} />
                    : (props.showDate as boolean) === true && rec.date && (
                      <span data-bf-part="meta" className="block text-xs text-muted-foreground">{rec.date}</span>
                    )}
                  {(props.showMeta as boolean) === true && <CardMeta rec={rec} />}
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
          <aside {...root} className="p-4 bg-muted/30 rounded-lg">
            <h4 data-bf-part="title" className="font-semibold text-foreground uppercase tracking-wide text-sm mb-4">
              {(props.title as string) || 'Popular Recipes'}
            </h4>
            <ul className="space-y-3">
              {popularRecipes.slice(0, maxItems).map((rec, i) => (
                <li key={i} className="flex items-center gap-3 group cursor-pointer">
                  {showThumbnails && (
                    <img
                      data-bf-part="image"
                      src={rec.image}
                      alt={rec.title}
                      className="w-12 h-12 rounded object-cover flex-shrink-0"
                    />
                  )}
                  <span data-bf-part="link" className="text-sm text-muted-foreground group-hover:text-foreground transition-colors">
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
        
        return (
          <footer {...root} className="p-6 border-t border-border bg-card">
            {(props.showNavigation as boolean) === true && footerNav.length > 0 && (
              <nav className="flex flex-wrap items-center justify-center gap-x-5 mb-2">
                {footerNav.map((item, i) => (
                  <a key={i} data-bf-part="link" href={item.link} className="inline-flex min-h-11 items-center text-base text-foreground hover:underline transition-colors">
                    {item.label}
                  </a>
                ))}
              </nav>
            )}
            {(props.showSocialLinks as boolean) !== false && footerSocial.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-1 mb-2">
                {footerSocial.filter((item) => socialHref(item.url)).map((item, i) => {
                  return (
                    <a key={i} href={socialHref(item.url)} aria-label={item.platform} onClick={(e) => e.preventDefault()} className="flex h-11 w-11 items-center justify-center">
                      <SocialIcon data-bf-part="icon" platform={item.platform} className="h-5 w-5 text-muted-foreground hover:text-foreground transition-colors" />
                    </a>
                  );
                })}
              </div>
            )}
            <p data-bf-part="text" className="text-center text-sm text-muted-foreground">
              {props.copyrightText as string}
            </p>
          </footer>
        );
      }

      case 'announcement-bar':
        return (
          <div {...root} className="py-1 px-4 text-center text-sm uppercase tracking-[0.16em] bg-primary text-primary-foreground font-ui">
            {(props.showIcon as boolean) === true && (
              <Megaphone className="inline-block h-4 w-4 mr-2 -mt-0.5" />
            )}
            <span data-bf-part="text" className="inline-block mr-2">{props.text as string}</span>
            {!!props.linkText && (
              <a data-bf-part="link" href={(props.linkUrl as string) || '#'} className="inline-block py-2 underline font-medium hover:opacity-80 transition-opacity"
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
        
        
        const tagGap = tagSpacing === 'compact' ? 'gap-2' : tagSpacing === 'relaxed' ? 'gap-5' : 'gap-3';
        
        return (
          <div {...root} className={cn(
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
                data-bf-part="chip"
                                href={tag.link}
                                className={cn(
                                    "text-base font-heading text-foreground underline-offset-4 transition-colors inline-flex items-center min-h-[40px]",
                  tagStyle === 'pills' && "px-4 py-2 rounded-full bg-muted hover:bg-muted/80",
                  tagStyle === 'underline' && "hover:underline",
                  tagStyle === 'minimal' && "uppercase tracking-wide hover:text-primary"
                )}
                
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
        const showRecipeImage = (props.showImage as boolean) !== false;
        const showRecipeExcerpt = (props.showExcerpt as boolean) !== false;
        const showRecipeCategory = (props.showCategory as boolean) !== false;
        const showRecipeDate = (props.showDate as boolean) === true;
        const imagePos = (props.imagePosition as string) || 'left';
        const listSquare = props.imageShape === 'square';

        return (
          <div {...root} className="space-y-8 p-4">
            {recipeListRecipes.map((recipe, i) => (
              <article 
                key={i}
                className={cn(
                  "flex gap-6",
                  imagePos === 'left' && "flex-col sm:flex-row",
                  imagePos === 'top' && "flex-col"
                )}
              >
                {showRecipeImage && (
                  <div data-bf-part="image" className={cn(
                                        "flex-shrink-0 overflow-hidden rounded-lg",
                    imagePos === 'left' && (listSquare ? "w-full aspect-square sm:w-48 sm:h-48" : "w-full h-56 sm:w-48 sm:h-48"),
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
                    <span data-bf-part="chip" className="block w-fit text-xs uppercase tracking-[0.12em] text-foreground font-ui">
                      {categoryNames(recipe)}
                    </span>
                  )}
                  <h3 data-bf-part="title" className="text-xl sm:text-2xl font-bold font-heading text-foreground hover:text-primary transition-colors cursor-pointer break-words">
                    {recipe.title}
                  </h3>
                  {showRecipeExcerpt && (
                    <p data-bf-part="text" className="text-muted-foreground leading-relaxed">
                      {recipe.excerpt}
                    </p>
                  )}
                  {(props.showByline as boolean) === true ? (
                    <CardByline rec={recipe} showDate={showRecipeDate} />
                  ) : (
                    showRecipeDate && recipe.date && (
                      <span data-bf-part="meta" className="block text-xs text-muted-foreground">
                        {recipe.date}
                      </span>
                    )
                  )}
                  {(props.showMeta as boolean) === true && <CardMeta rec={recipe} />}
                  {!!recipe.link && (
                    <a
                      data-bf-part="link"
                      href={recipe.link}
                      onClick={(e) => e.preventDefault()}
                      className="inline-flex items-center min-h-[44px] text-sm font-medium text-primary hover:underline"
                    >
                      {strings.viewRecipe}
                    </a>
                  )}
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
              <button key="1" data-bf-part="link" className="min-w-[44px] min-h-[44px] px-3 rounded hover:bg-muted">1</button>
            );
            if (startPage > 2) {
              pages.push(<span key="dots1" className="px-2">…</span>);
            }
          }

          for (let i = startPage; i <= endPage; i++) {
            pages.push(
              <button
                key={i}
                data-bf-part="link"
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
              <button key={totalPages} data-bf-part="link" className="min-w-[44px] min-h-[44px] px-3 rounded hover:bg-muted">
                {totalPages}
              </button>
            );
          }

          return pages;
        };

        return (
          <div {...root} className="flex flex-wrap items-center justify-center gap-1 sm:gap-2 py-6 sm:py-8 px-2">
            {currentPage > 1 && (
              <button data-bf-part="link" className="min-h-[44px] px-3 sm:px-4 rounded hover:bg-muted">
                Previous
              </button>
            )}
            {paginationStyle === 'numbers' && showPageNums && renderPageNumbers()}
            <button data-bf-part="link" className="min-h-[44px] px-3 sm:px-4 rounded hover:bg-muted disabled:opacity-50" disabled={currentPage === totalPages}>
              Next Page
            </button>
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
              {...root}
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
              {...root}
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
        if (!(showCat && metaCategories.length) && !hasAuthor && !hasDate) {
          return (
            <p {...root} className="mx-4 my-3 rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">
              Post details (categories, author, date) are filled in from the post being shown.
            </p>
          );
        }
        return (
          <div {...root} className="px-4 py-3 space-y-2">
            {showCat && metaCategories.length > 0 && (
              <p data-bf-part="chip" className="w-fit text-xs uppercase tracking-widest font-medium text-primary">
                {metaCategories.map((cat, i) => (
                  <span key={i}>
                    {i > 0 && ', '}
                    {cat.name}
                  </span>
                ))}
              </p>
            )}
            {(hasAuthor || hasDate) && (
              <div data-bf-part="meta" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs uppercase tracking-wide text-muted-foreground">
                {hasAuthor && (
                  <span className="flex items-center gap-1.5">
                    <User className="h-4 w-4" />
                    {`${(props.authorPrefix as string) || strings.writtenBy} `}
                    <span className="font-medium">{props.author as string}</span>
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
          <div {...root} className="px-4 py-2">
            <span data-bf-part="button" className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border px-4 text-sm font-medium text-foreground">
              <Heart className="h-4 w-4" aria-hidden="true" />
              {(props.label as string) || strings.like}
              <span className="tabular-nums">12</span>
            </span>
          </div>
        );

      case 'share-buttons':
        return (
          <ShareButtons
            root={root}
            labels={{
              title: (props.title as string) || strings.shareThis,
              x: strings.shareX,
              facebook: strings.shareFacebook,
              copy: strings.copyLink,
              copied: strings.linkCopied,
              share: strings.shareNative,
            }}
            showX={(props.showX as boolean) !== false}
            showFacebook={(props.showFacebook as boolean) !== false}
            showCopy={(props.showCopy as boolean) !== false}
            showNative={(props.showNative as boolean) !== false}
          />
        );

      case 'page-header': {
        const phAlign = (props.align as string) || 'left';
        
        
        return (
          <div {...root} className={cn(
            "px-4 py-10",
            phAlign === 'center' && 'text-center',
            phAlign === 'right' && 'text-right'
          )}>
            <h1 data-bf-part="title" className="text-3xl sm:text-4xl font-bold font-heading text-foreground break-words">
              {(props.title as string) || <span className="text-muted-foreground opacity-60">(no title)</span>}
            </h1>
            {props.description && (
              <p data-bf-part="text" className={cn("mt-3 text-lg text-muted-foreground max-w-2xl", phAlign === 'center' && 'mx-auto', phAlign === 'right' && 'ml-auto')}>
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
          <div {...root} className="px-4 py-6">
            {props.title && (
              <h3 data-bf-part="title" className="text-xl font-bold font-heading text-foreground mb-4">
                {props.title as string}
              </h3>
            )}
            <ul className={cn(
              "space-y-2",
              ingColumns === 2 && "sm:grid sm:grid-cols-2 sm:gap-x-8 sm:space-y-0 sm:gap-y-2"
            )}>
              {ingItems.map((item, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span data-bf-part="icon" className="mt-1.5 h-1.5 w-1.5 rounded-full flex-shrink-0 bg-current text-primary" />
                  <span data-bf-part="text" className="text-sm text-foreground/85">{item.text}</span>
                </li>
              ))}
            </ul>
          </div>
        );
      }

      case 'recipe-details':
        return (
          <RecipeDetails
            root={root}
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

  // Hidden blocks are dimmed in the builder; the live site and full preview leave them out.
  const block = props.hidden === true ? <div className="opacity-40" data-hidden="true">{renderComponent()}</div> : renderComponent();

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
