/* eslint-disable @next/next/no-img-element, react/no-unescaped-entities */
import { sanitizeContent } from "./sanitize";
import { socialHref } from "./links";
import { BlogComponent } from "./types";
import { cn } from "./cn";
import {
    Facebook,
    Instagram,
    Twitter,
    Mail,
    User,
    Clock,
    Users,
    Youtube,
    Linkedin,
    Link2,
    Megaphone,
    Flame,
    Calendar,
    Image as ImageIcon,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { RecipeDetails } from "./RecipeDetails";
import type { Recipe } from "@/types/recipe";
import { SocialIcon } from "./SocialIcon";

/**
 * Renders an image, or a neutral placeholder when the source is missing. This
 * avoids passing an empty string to <img src> (which triggers a browser
 * re-download of the page) for data-bound entries without an image.
 */
const SafeImage = ({
    src,
    alt,
    className,
}: {
    src?: string | null;
    alt?: string;
    className?: string;
}) => {
    if (src) {
        return <img src={src} alt={alt ?? ""} className={className} />;
    }
    return (
        <div className={cn("flex items-center justify-center bg-muted", className)}>
            <ImageIcon className="h-8 w-8 text-muted-foreground/40" />
        </div>
    );
};
/** Wraps children in a link when an href exists; otherwise renders them as-is. */
const MaybeLink = ({
    href,
    className,
    children,
}: {
    href?: string;
    className?: string;
    children: React.ReactNode;
}) =>
    href ? (
        <a href={href} className={className}>
            {children}
        </a>
    ) : (
        <span className={className}>{children}</span>
    );
import { blockAttrs } from "./style";
import { PublicComments } from "./PublicComments";
import { NewsletterForm } from "./NewsletterForm";
import { ContactForm } from "./ContactForm";
import { t } from "./i18n";
import { ShareButtons } from "./ShareButtons";
import { LikeButton } from "./LikeButton";
import { PublicHeader } from "./PublicHeader";
import { SearchBar } from "./SearchBar";
import { mergeWithDefaults, applyBinding, type DataContext } from "./schema";

const SOCIAL_ICON_MAP: Record<string, LucideIcon> = {
    Facebook,
    Instagram,
    Twitter,
    Mail,
    YouTube: Youtube,
    LinkedIn: Linkedin,
    Website: Link2,
};

type RecipeItem = {
    title?: string;
    excerpt?: string;
    image?: string;
    category?: string;
    /** All categories of the entry; each links to its category page when it has a link. */
    categories?: { name: string; link?: string }[];
    prepTime?: string;
    cookTime?: string;
    servings?: string;
    date?: string;
    author?: string;
    authorPrefix?: string;
    link?: string;
};

/** Comma-separated category names, each a link to its category page when one is known. */
const CardCategories = ({ rec, className }: { rec: { category?: string; categories?: { name: string; link?: string }[] }; className?: string }) => {
    const cats = rec.categories?.length ? rec.categories : rec.category ? [{ name: rec.category }] : [];
    if (cats.length === 0) return null;
    return (
        <p data-bf-part="chip" className={className}>
            {cats.map((c, i) => (
                <span key={i}>
                    {i > 0 && ", "}
                    {c.link ? <a href={c.link} className="inline-flex min-h-8 items-center hover:underline">{c.name}</a> : c.name}
                </span>
            ))}
        </p>
    );
};

/** "Written by X · date" line under a card title. */
const CardByline = ({ rec, showDate = true }: { rec: RecipeItem; showDate?: boolean }) => {
    const date = showDate ? rec.date : "";
    if (!rec.author && !date) return null;
    return (
        <p data-bf-part="meta" className="text-xs uppercase tracking-wide text-muted-foreground">
            {rec.author && <>{rec.authorPrefix ? `${rec.authorPrefix} ` : ""}{rec.author}</>}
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
    /** When set, a comments-section renders live comments for this page. */
    pageId?: string;
    /** Collection entry id; scopes live comments to that entry. */
    entryId?: string;
    /** Data-binding context (current entry/category + prefetched query results). */
    dataContext?: DataContext;
}

/**
 * Read-only renderer for a single stored component. Mirrors the admin builder's
 * ComponentPreview (minus the drag-and-drop editing chrome) so a published page
 * looks identical to its preview.
 */
export const ComponentPreview = ({ component, pageId, entryId, dataContext }: ComponentPreviewProps) => {
    const { type } = component;
    const merged = mergeWithDefaults(type, component.props);
    const props = applyBinding({ id: component.id, type, props: merged }, dataContext);

    if (props.hidden === true || (props.hideOnCategory === true && dataContext?.category)) return null;
    const root = blockAttrs(type, component.id);

    const renderComponent = () => {
        switch (type) {
            case 'header':
                return <PublicHeader props={props} i18n={dataContext?.i18n} root={root} />;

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
                                {(props.title as string) || t(dataContext?.i18n, 'heroTitle')}
                            </h1>
                            <p data-bf-part="text" className={cn("text-base md:text-lg max-w-2xl text-foreground/70", heroBlockAlign)}>
                                {(props.subtitle as string) || t(dataContext?.i18n, 'heroSubtitle')}
                            </p>
                            {(props.showSearch as boolean) !== false && (
                                <div className={cn("mt-6 max-w-md", heroBlockAlign)}>
                                    <SearchBar
                                        i18n={dataContext?.i18n}
                                        bare
                                        placeholder={(props.searchPlaceholder as string) || undefined}
                                        buttonText={(props.searchButtonText as string) || undefined}
                                    />
                                </div>
                            )}
                        </div>
                    </div>
                );
            }

            case 'navigation': {
                const navItems = (props.items as { label: string; link: string }[]) || [];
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
                            <div dangerouslySetInnerHTML={{ __html: sanitizeContent((props.content as string) || '<p>Start writing your content here...</p>') }} />
                        </div>
                    </div>
                );
            }

            case 'image-block':
                if (!props.src) return null;
                return (
                    <figure {...root} className={cn(
                        "p-4",
                        (props.fullWidthOnMobile as boolean) === true && "max-sm:px-0",
                        props.alignment === 'center' && "text-center",
                        props.alignment === 'right' && "text-right"
                    )}>
                        <img
                            data-bf-part="image"
                            src={props.src as string}
                            alt={(props.alt as string) || (props.caption as string) || ''}
                            className={cn(
                                "h-auto inline-block w-full",
                                (props.fullWidthOnMobile as boolean) === true ? "sm:rounded-lg" : "rounded-lg",
                                (props.size === 'small') && "max-w-xs",
                                (!props.size || props.size === 'medium') && "max-w-md",
                                props.size === 'large' && "max-w-2xl",
                                (props.fullWidthOnMobile as boolean) === true && "max-sm:max-w-none"
                            )}
                        />
                        {!!props.caption && (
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
                        {galleryImages.filter((img) => !!img.src).map((img, i) => (
                            <div key={i} data-bf-part="image" className="relative group overflow-hidden rounded-lg aspect-square">
                                <img src={img.src} alt={img.alt || img.category || ''} loading="lazy" className="w-full h-full object-cover transition-transform group-hover:scale-105" />
                                {(props.showOverlay as boolean) !== false && !!img.category && (
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent flex items-end p-4">
                                        <span data-bf-part="meta" className="text-white font-medium uppercase tracking-wide text-sm">{img.category}</span>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                );
            }

            case 'category-cards': {
                const categories = (props.categories as { name: string; image: string; link: string; description?: string }[]) || [];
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
                                <SafeImage src={cat.image} alt={cat.name} className="w-full h-full object-cover transition-transform group-hover:scale-105" />
                                <span data-bf-part="title" className="absolute left-4 bottom-4 text-white text-sm font-medium font-ui uppercase tracking-[0.16em] break-words max-w-[85%]">{cat.name}</span>
                            </a>
                        ))}
                        {!stacked && categories.map((cat, i) => (
                            <a key={i} data-bf-part="card" href={cat.link} className="relative group overflow-hidden rounded-lg aspect-[4/3]">
                                <SafeImage src={cat.image} alt={cat.name} className="w-full h-full object-cover transition-transform group-hover:scale-105" />
                                <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center text-center p-3">
                                    <span data-bf-part="title" className="text-white text-base sm:text-lg font-medium uppercase tracking-wider break-words max-w-full">{cat.name}</span>
                                    {cat.description && (
                                        <span data-bf-part="text" className="text-white/80 text-xs mt-1 line-clamp-2">{cat.description}</span>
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
                                        <a data-bf-part="link" href={item.link} className="flex min-h-11 items-center text-sm text-muted-foreground hover:text-foreground cursor-pointer">{item.label}</a>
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
                                <img data-bf-part="image" src={props.image as string} alt="" className="w-full max-w-xs aspect-[4/3] object-cover rounded-lg mx-auto mb-4" />
                            ) : null}
                            <h3 data-bf-part="title" className={cn("text-2xl sm:text-3xl font-light font-heading", (props.showSubtitle as boolean) !== false ? "mb-2" : "mb-6")}>
                                {(props.title as string) || t(dataContext?.i18n, 'newsletterTitle')}
                            </h3>
                            {(props.showSubtitle as boolean) !== false && (
                                <p data-bf-part="text" className="mb-6 text-primary-foreground/80">
                                    {(props.subtitle as string) || t(dataContext?.i18n, 'newsletterSubtitle')}
                                </p>
                            )}
                            <NewsletterForm
                                placeholder={(props.placeholder as string) || t(dataContext?.i18n, 'newsletterPlaceholder')}
                                buttonText={(props.buttonText as string) || t(dataContext?.i18n, 'newsletterButton')}
                                i18n={dataContext?.i18n}
                                
                            />
                        </div>
                    </div>
                );
            }

            case 'contact-form':
                return (
                    <div {...root} className="p-6 md:p-10">
                        <div className="max-w-xl mx-auto">
                            <h3 data-bf-part="title" className="text-2xl font-bold font-heading mb-2 text-center">
                                {(props.title as string) || t(dataContext?.i18n, 'contactFormTitle')}
                            </h3>
                            <p data-bf-part="text" className="mb-6 text-center text-muted-foreground">{(props.subtitle as string) || t(dataContext?.i18n, 'contactFormSubtitle')}</p>
                            <ContactForm
                                buttonText={(props.buttonText as string) || t(dataContext?.i18n, 'contactSend')}
                                showSubject={(props.showSubject as boolean) ?? true}
                                i18n={dataContext?.i18n}
                            />
                        </div>
                    </div>
                );

            case 'author-bio': {
                const authorLayout = (props.layout as string) || 'responsive';
                const authorImageSize = (props.imageSize as string) || 'md';
                const authorImageShape = (props.imageShape as string) || 'circle';
                const authorAlignment = (props.alignment as string) || 'left';
                
                
                
                
                
                
                
                
                const authorSocialLinks = (props.socialLinks as { platform: string; url: string }[]) || [];

                const imageSizeClasses: Record<string, string> = { 'sm': 'w-16 h-16', 'md': 'w-20 h-20', 'lg': 'w-28 h-28', 'xl': 'w-36 h-36' };
                const imageShapeClasses: Record<string, string> = { 'circle': 'rounded-full', 'rounded': 'rounded-lg', 'square': 'rounded-none' };
                
                
                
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
                        <div data-bf-part="image" className={cn(
                            imageSizeClasses[authorImageSize],
                            imageShapeClasses[authorImageShape],
                            'bg-card overflow-hidden flex-shrink-0',
                            authorLayout === 'vertical' && authorAlignment === 'center' && 'mx-auto',
                            authorLayout === 'vertical' && authorAlignment === 'right' && 'ml-auto',
                        )}>
                            {props.image ? (
                                <img src={props.image as string} alt={(props.name as string) || 'Author'} className="w-full h-full object-cover" />
                            ) : (
                                <User className="w-full h-full p-4 text-muted-foreground" />
                            )}
                        </div>

                        <div className={cn('flex-1', authorLayout === 'responsive' && 'mt-3 sm:mt-0')}>
                            <h4 data-bf-part="title" className="text-lg font-bold mb-2 text-foreground">
                                {(props.name as string) || 'Author Name'}
                            </h4>
                            <p data-bf-part="text" className="text-sm leading-relaxed italic text-muted-foreground">
                                {(props.bio as string) || 'A passionate food blogger sharing delicious recipes and culinary adventures.'}
                            </p>

                            {authorSocialLinks.length > 0 && (
                                <div className={cn(
                                    'flex gap-3 mt-4',
                                    authorAlignment === 'center' && 'justify-center',
                                    authorAlignment === 'right' && 'justify-end',
                                )}>
                                    {authorSocialLinks.filter((link) => !!socialHref(link.url)).map((link, index) => (
                                        <a key={index} href={socialHref(link.url)} target="_blank" rel="noopener noreferrer" className="p-2 -m-1 hover:opacity-70 transition-opacity text-foreground" aria-label={link.platform}>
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
                    <SearchBar
                        i18n={dataContext?.i18n}
                        placeholder={props.placeholder as string | undefined}
                        root={root}
                    />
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
                                <a key={i} href={socialHref(item.url)} className="flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-foreground transition-colors" aria-label={item.platform}>
                                    <SocialIcon data-bf-part="icon" platform={item.platform} className="h-5 w-5" />
                                </a>
                            );
                        })}
                    </div>
                );
            }

            case 'comments-section': {
                // Only real threads are shown publicly; category and archive
                // templates have no target, so the block is omitted there.
                if (!pageId) return null;
                const commentTitle = (props.title as string) || t(dataContext?.i18n, 'comments');
                return <PublicComments root={root} pageId={pageId} entryId={entryId} title={commentTitle} allowReplies={(props.allowReplies as boolean) !== false} i18n={dataContext?.i18n} />;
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
                return <div {...root} style={{ height: `${(props.height as number) ?? 40}px` }} />;

            case 'recipe-grid': {
                const recipes = (props.recipes as RecipeItem[]) || [];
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
                                    <MaybeLink href={rec.link} className="block">
                                        <SafeImage src={rec.image} alt={rec.title} className={cn("w-full object-cover", gridSquare ? "aspect-square" : "aspect-[4/3]")} />
                                    </MaybeLink>
                                )}
                                <div className="p-3 sm:p-4 space-y-2">
                                    {(props.showCategory as boolean) !== false && (
                                        <CardCategories rec={rec} className="w-fit text-xs uppercase tracking-wide text-muted-foreground" />
                                    )}
                                    <MaybeLink href={rec.link} className="block space-y-2">
                                        <h3 data-bf-part="title" className="text-lg font-heading font-bold text-foreground break-words">{rec.title}</h3>
                                        {(props.showExcerpt as boolean) !== false && (
                                            <p data-bf-part="text" className={gridFullExcerpt ? "text-base leading-relaxed text-foreground font-body" : "text-sm text-muted-foreground line-clamp-2"}>{rec.excerpt}</p>
                                        )}
                                        {(props.showByline as boolean) === true
                                            ? <CardByline rec={rec} />
                                            : (props.showDate as boolean) === true && rec.date && (<span data-bf-part="meta" className="block text-xs text-muted-foreground">{rec.date}</span>)}
                                        {(props.showMeta as boolean) === true && <CardMeta rec={rec} />}
                                    </MaybeLink>
                                </div>
                            </article>
                        ))}
                    </div>
                );
            }

            case 'popular-recipes': {
                const popularRecipes = (props.recipes as RecipeItem[]) || [];
                const maxItems = (props.maxItems as number) || 5;
                const showThumbnails = (props.showThumbnails as boolean) !== false;
                return (
                    <aside {...root} className="p-4 bg-muted/30 rounded-lg">
                        <h4 data-bf-part="title" className="font-semibold text-foreground uppercase tracking-wide text-sm mb-4">
                            {(props.title as string) || 'Popular Recipes'}
                        </h4>
                        <ul className="space-y-3">
                            {popularRecipes.slice(0, maxItems).map((rec, i) => (
                                <li key={i}>
                                    <MaybeLink href={rec.link} className="flex items-center gap-3 group py-1 min-h-[48px]">
                                        {showThumbnails && (
                                            <span data-bf-part="image" className="block w-12 h-12 rounded overflow-hidden flex-shrink-0"><SafeImage src={rec.image} alt={rec.title} className="w-full h-full object-cover" /></span>
                                        )}
                                        <span data-bf-part="link" className="text-sm text-muted-foreground group-hover:text-foreground transition-colors break-words min-w-0">{rec.title}</span>
                                    </MaybeLink>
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
                                    <a key={i} data-bf-part="link" href={item.link} className="inline-flex min-h-11 items-center text-base text-foreground hover:underline transition-colors">{item.label}</a>
                                ))}
                            </nav>
                        )}
                        {(props.showSocialLinks as boolean) !== false && footerSocial.length > 0 && (
                            <div className="flex flex-wrap items-center justify-center gap-1 mb-2">
                                {footerSocial.filter((item) => socialHref(item.url)).map((item, i) => {
                                    return (
                                        <a key={i} href={socialHref(item.url)} aria-label={item.platform} className="flex h-11 w-11 items-center justify-center">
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
                        {(props.showIcon as boolean) === true && (<Megaphone className="inline-block h-4 w-4 mr-2 -mt-0.5" />)}
                        <span data-bf-part="text" className="inline-block mr-2">{props.text as string}</span>
                        {!!props.linkText && (
                            <a data-bf-part="link" href={(props.linkUrl as string) || '#'} className="inline-block py-2 underline font-medium hover:opacity-80 transition-opacity">
                                {props.linkText as string}
                            </a>
                        )}
                    </div>
                );

            case 'category-tags': {
                const tags = (props.tags as TagItem[]) || [];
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
                    )}>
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
                const recipeListRecipes = (props.recipes as RecipeItem[]) || [];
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
                                        <MaybeLink href={recipe.link} className="block w-full h-full">
                                            <SafeImage src={recipe.image} alt={recipe.title} className="w-full h-full object-cover hover:scale-105 transition-transform duration-300" />
                                        </MaybeLink>
                                    </div>
                                )}
                                <div className="flex-1 space-y-2">
                                    {showRecipeCategory && (
                                        <CardCategories rec={recipe} className="w-fit text-xs uppercase tracking-[0.12em] text-foreground font-ui" />
                                    )}
                                    <h3 data-bf-part="title" className="text-xl sm:text-2xl font-bold font-heading text-foreground hover:text-primary transition-colors break-words">
                                        <MaybeLink href={recipe.link}>{recipe.title}</MaybeLink>
                                    </h3>
                                    {showRecipeExcerpt && (<p data-bf-part="text" className="text-muted-foreground leading-relaxed">{recipe.excerpt}</p>)}
                                    {(props.showByline as boolean) === true
                                        ? <CardByline rec={recipe} showDate={showRecipeDate} />
                                        : showRecipeDate && recipe.date && (<span data-bf-part="meta" className="block text-xs text-muted-foreground">{recipe.date}</span>)}
                                    {(props.showMeta as boolean) === true && <CardMeta rec={recipe} />}
                                    {!!recipe.link && (
                                        <a data-bf-part="link" href={recipe.link} className="inline-flex items-center min-h-[44px] text-sm font-medium text-primary hover:underline">
                                            {t(dataContext?.i18n, 'viewRecipe')}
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
                const totalPages = (props.totalPages as number) || 1;
                // Only real, multi-page results are shown on the live site; a
                // block that is not linked to data would show made-up pages.
                const paginationBound = (props.binding as { mode?: string } | undefined)?.mode === 'query';
                if (!paginationBound || totalPages <= 1) return null;
                const paginationStyle = (props.variant as string) || 'numbers';
                const showPageNums = (props.showPageNumbers as boolean) !== false;
                const maxVisible = (props.maxVisiblePages as number) || 5;
                // When bound to a real query these become live links; otherwise
                // (static/builder) they behave as plain anchors that no-op.
                const pageHref = (n: number) => `?page=${n}`;
                const PAGE_LINK =  "inline-flex items-center justify-center min-w-[44px] min-h-[44px] px-3 rounded hover:bg-muted";

                const renderPageNumbers = () => {
                    const pages: React.ReactNode[] = [];
                    const startPage = Math.max(1, currentPage - Math.floor(maxVisible / 2));
                    const endPage = Math.min(totalPages, startPage + maxVisible - 1);

                    if (startPage > 1) {
                        pages.push(<a key="1" data-bf-part="link" href={pageHref(1)} className={PAGE_LINK}>1</a>);
                        if (startPage > 2) pages.push(<span key="dots1" className="px-2">…</span>);
                    }

                    for (let i = startPage; i <= endPage; i++) {
                        pages.push(
                            <a key={i} data-bf-part="link" href={pageHref(i)} aria-current={i === currentPage ? "page" : undefined} className={cn(PAGE_LINK, i === currentPage ? "underline underline-offset-4 font-medium" : "hover:bg-muted")}>
                                {i}
                            </a>
                        );
                    }

                    if (endPage < totalPages) {
                        if (endPage < totalPages - 1) pages.push(<span key="dots2" className="px-2">…</span>);
                        pages.push(<a key={totalPages} data-bf-part="link" href={pageHref(totalPages)} className={PAGE_LINK}>{totalPages}</a>);
                    }

                    return pages;
                };

                const prevDisabled = currentPage <= 1;
                const nextDisabled = currentPage >= totalPages;

                return (
                    <div {...root} className="flex flex-wrap items-center justify-center gap-1 sm:gap-2 py-6 sm:py-8 px-2">
                        {!prevDisabled && (
                            <a
                                data-bf-part="link"
                                href={pageHref(currentPage - 1)}
                                className="inline-flex items-center min-h-[44px] px-3 sm:px-4 rounded hover:bg-muted"
                            >
                                {t(dataContext?.i18n, 'previous')}
                            </a>
                        )}
                        {paginationStyle === 'numbers' && showPageNums && renderPageNumbers()}
                        <a
                            data-bf-part="link"
                            href={nextDisabled ? undefined : pageHref(currentPage + 1)}
                            className={cn("inline-flex items-center min-h-[44px] px-3 sm:px-4 rounded hover:bg-muted", nextDisabled && "pointer-events-none opacity-50")}
                        >
                            {t(dataContext?.i18n, 'nextPage')}
                        </a>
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
                // Subtract the shared gap from each column's basis so the two
                // columns + gap never exceed 100% (which caused a horizontal
                // scrollbar). Columns stack full-width on mobile.
                const totalWidth = leftWidth + rightWidth || 100;
                const leftBasis = `calc(${leftWidth}% - ${((gap * leftWidth) / totalWidth).toFixed(2)}px)`;
                const rightBasis = `calc(${rightWidth}% - ${((gap * rightWidth) / totalWidth).toFixed(2)}px)`;

                return (
                    <div {...root} className={cn("flex gap-y-6 lg:gap-y-0", columnDirection)} style={{ columnGap: `${gap}px` }}>
                        <div style={{ flex: `0 1 ${leftBasis}` }} className="w-full min-w-0 lg:w-auto">
                            {leftContent.length > 0 && (
                                <div className="space-y-2">
                                    {leftContent.map((nested) => (
                                        <ComponentPreview key={nested.id} component={nested} pageId={pageId} entryId={entryId} dataContext={dataContext} />
                                    ))}
                                </div>
                            )}
                        </div>
                        <div style={{ flex: `0 1 ${rightBasis}` }} className="w-full min-w-0 lg:w-auto">
                            {rightContent.length > 0 && (
                                <div className="space-y-2">
                                    {rightContent.map((nested) => (
                                        <ComponentPreview key={nested.id} component={nested} pageId={pageId} entryId={entryId} dataContext={dataContext} />
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                );
            }

            case 'post-meta': {
                const showCat = (props.showCategory as boolean) ?? true;
                const showAuthor = (props.showAuthor as boolean) ?? true;
                const showDate = (props.showDate as boolean) ?? true;
                const metaCategories = (props.categories as { name: string; link?: string }[] | undefined)
                    ?? (props.category ? [{ name: props.category as string, link: props.categoryLink as string | undefined }] : []);
                const hasAuthor = showAuthor && !!props.author;
                const hasDate = showDate && !!props.date;
                return (
                    <div {...root} className="px-4 py-3 space-y-2">
                        {showCat && metaCategories.length > 0 && (
                            <p data-bf-part="chip" className="w-fit text-xs uppercase tracking-widest font-medium text-primary">
                                {metaCategories.map((cat, i) => (
                                    <span key={i}>
                                        {i > 0 && ', '}
                                        {cat.link ? (
                                            <a href={cat.link} className="inline-flex min-h-8 items-center hover:underline">{cat.name}</a>
                                        ) : cat.name}
                                    </span>
                                ))}
                            </p>
                        )}
                        {(hasAuthor || hasDate) && (
                            <div data-bf-part="meta" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs uppercase tracking-wide text-muted-foreground">
                                {hasAuthor && (
                                    <span className="flex items-center gap-1.5">
                                        <User className="h-4 w-4" />
                                        {(props.authorPrefix as string) ? `${props.authorPrefix} ` : ''}
                                        <span className="font-medium">{props.author as string}</span>
                                    </span>
                                )}
                                {hasAuthor && hasDate && <span>·</span>}
                                {hasDate && (
                                    <span className="flex items-center gap-1.5"><Calendar className="h-4 w-4" />{props.date as string}</span>
                                )}
                            </div>
                        )}
                    </div>
                );
            }

            case 'like-button':
                // Needs a real target; category and archive templates have none.
                if (!pageId && !entryId) return null;
                return (
                    <LikeButton
                        root={root}
                        pageId={pageId}
                        entryId={entryId}
                        labels={{
                            like: (props.label as string) || t(dataContext?.i18n, 'like'),
                            liked: t(dataContext?.i18n, 'liked'),
                            error: t(dataContext?.i18n, 'likeError'),
                        }}
                    />
                );

            case 'share-buttons':
                return (
                    <ShareButtons
                        root={root}
                        labels={{
                            title: (props.title as string) || t(dataContext?.i18n, 'shareThis'),
                            x: t(dataContext?.i18n, 'shareX'),
                            facebook: t(dataContext?.i18n, 'shareFacebook'),
                            copy: t(dataContext?.i18n, 'copyLink'),
                            copied: t(dataContext?.i18n, 'linkCopied'),
                            share: t(dataContext?.i18n, 'shareNative'),
                        }}
                        showX={(props.showX as boolean) !== false}
                        showFacebook={(props.showFacebook as boolean) !== false}
                        showCopy={(props.showCopy as boolean) !== false}
                        showNative={(props.showNative as boolean) !== false}
                    />
                );

            case 'page-header': {
                const phAlign = (props.align as string) || 'left';
                
                
                if (!props.title && !props.description) return null;
                return (
                    <div {...root} className={cn("px-4 py-10", phAlign === 'center' && 'text-center', phAlign === 'right' && 'text-right')}>
                        {!!props.title && (
                            <h1 data-bf-part="title" className="text-3xl sm:text-4xl font-bold font-heading text-foreground break-words">
                                {props.title as string}
                            </h1>
                        )}
                        {!!props.description && (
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
                        {!!props.title && (
                            <h3 data-bf-part="title" className="text-xl font-bold font-heading text-foreground mb-4">
                                {props.title as string}
                            </h3>
                        )}
                        <ul className={cn("space-y-2", ingColumns === 2 && "sm:grid sm:grid-cols-2 sm:gap-x-8 sm:space-y-0 sm:gap-y-2")}>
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
                        ingredientsTitle={props.ingredientsTitle as string | undefined}
                        stepsTitle={props.stepsTitle as string | undefined}
                        notesTitle={props.notesTitle as string | undefined}
                        showTimes={(props.showTimes as boolean) !== false}
                        i18n={dataContext?.i18n}
                    />
                );

            default:
                return null;
        }
    };

    return renderComponent();
};
