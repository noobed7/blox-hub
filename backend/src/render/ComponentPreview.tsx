"use client";
/* eslint-disable @next/next/no-img-element, react/no-unescaped-entities */
import { useState, useEffect } from "react";
import { BlogComponent } from "./types";
import { cn } from "./cn";
import {
    Search,
    Menu,
    Facebook,
    Instagram,
    Twitter,
    Mail,
    User,
    Clock,
    Users,
    X,
    Youtube,
    Linkedin,
    Link2,
    Megaphone,
    Calendar,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "./ui";
import { Input } from "./ui";
import { Badge } from "./ui";
import { StyledBlock } from "./StyledBlock";
import { PublicComments } from "./PublicComments";
import { mergeWithDefaults, type StyleProps } from "./schema";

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
    prepTime?: string;
    cookTime?: string;
    servings?: string;
    date?: string;
    link?: string;
};
type TagItem = { label: string; link: string };

interface ComponentPreviewProps {
    component: BlogComponent;
    /** When set, a comments-section renders live comments for this page. */
    pageId?: string;
}

/**
 * Read-only renderer for a single stored component. Mirrors the admin builder's
 * ComponentPreview (minus the drag-and-drop editing chrome) so a published page
 * looks identical to its preview.
 */
export const ComponentPreview = ({ component, pageId }: ComponentPreviewProps) => {
    const { type } = component;
    const props = mergeWithDefaults(type, component.props);

    const renderComponent = () => {
        switch (type) {
            case 'header': {
                const HeaderComponent = () => {
                    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
                    const [searchOpen, setSearchOpen] = useState(false);
                    const [searchQuery, setSearchQuery] = useState('');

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
                            setSearchQuery('');
                        }

                        return () => document.removeEventListener('keydown', handleEscape);
                    }, [searchOpen]);

                    const titleSize = (props.titleSize as string) || 'xl';
                    const titleFont = (props.titleFont as string) || 'heading';
                    const titleColor = (props.titleColor as string) || 'hsl(var(--foreground))';
                    const titleAlign = (props.titleAlign as string) || 'left';
                    const logoSize = (props.logoSize as string) || 'md';
                    const bgColor = (props.backgroundColor as string) || 'hsl(var(--background))';
                    const headerLeftWidth = (props.leftWidth as number) || 20;
                    const headerCenterWidth = (props.centerWidth as number) || 60;
                    const headerRightWidth = (props.rightWidth as number) || 20;
                    const logoSpacing = (props.logoSpacing as string) || 'normal';
                    const showMenu = (props.showMenu as boolean) ?? true;
                    const showSearch = (props.showSearch as boolean) ?? true;
                    const sticky = (props.sticky as boolean) ?? false;
                    const navItems = (props.navItems as { label: string; link: string }[]) || [];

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

                    const spacingClasses: Record<string, string> = {
                        'tight': 'gap-2',
                        'normal': 'gap-3',
                        'relaxed': 'gap-4',
                        'loose': 'gap-6',
                    };

                    const alignClasses: Record<string, string> = {
                        'left': 'justify-start',
                        'center': 'justify-center',
                        'right': 'justify-end',
                    };

                    return (
                        <>
                            <header
                                className={cn("flex items-center p-4 border-b relative", sticky && "sticky top-0 z-30")}
                                style={{
                                    backgroundColor: bgColor,
                                    borderColor: 'hsl(var(--border, var(--foreground) / 0.1))',
                                }}
                            >
                                <div
                                    className="flex items-center justify-start"
                                    style={{ width: `${headerLeftWidth}%` }}
                                >
                                    {showMenu && navItems.length > 0 && (
                                        <button
                                            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                                            className="cursor-pointer hover:opacity-70 transition-opacity"
                                            aria-label="Toggle menu"
                                        >
                                            <Menu className="h-5 w-5" style={{ color: 'hsl(var(--foreground) / 0.6)' }} />
                                        </button>
                                    )}
                                </div>

                                <div
                                    className={`flex items-center ${spacingClasses[logoSpacing]} ${alignClasses[titleAlign]}`}
                                    style={{ width: `${headerCenterWidth}%` }}
                                >
                                    {!!props.logo && (
                                        <img
                                            src={props.logo as string}
                                            alt={(props.title as string) || 'Logo'}
                                            className={`${logoSizes[logoSize]} w-auto object-contain flex-shrink-0`}
                                        />
                                    )}
                                    {!!props.title && (
                                        <span
                                            className={`${sizeClasses[titleSize]} font-bold`}
                                            style={{
                                                fontFamily: fontFamilies[titleFont],
                                                color: titleColor,
                                            }}
                                        >
                                            {props.title as string}
                                        </span>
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

                                <div
                                    className="flex items-center justify-end"
                                    style={{ width: `${headerRightWidth}%` }}
                                >
                                    {showSearch && (
                                        <button
                                            onClick={() => setSearchOpen(true)}
                                            className="cursor-pointer hover:opacity-70 transition-opacity"
                                            aria-label="Open search"
                                        >
                                            <Search className="h-5 w-5" style={{ color: 'hsl(var(--foreground) / 0.6)' }} />
                                        </button>
                                    )}
                                </div>
                            </header>

                            {mobileMenuOpen && navItems.length > 0 && (
                                <div
                                    className="fixed inset-0 z-50"
                                    onClick={() => setMobileMenuOpen(false)}
                                >
                                    <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />

                                    <div
                                        className="absolute left-0 top-0 bottom-0 w-80 shadow-2xl animate-in slide-in-from-left duration-300"
                                        style={{ backgroundColor: bgColor }}
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <div
                                            className="flex items-center justify-between p-5 border-b"
                                            style={{ borderColor: 'hsl(var(--border, var(--foreground) / 0.1))' }}
                                        >
                                            <span
                                                className="font-bold text-xl"
                                                style={{ fontFamily: fontFamilies[titleFont], color: titleColor }}
                                            >
                                                Menu
                                            </span>
                                            <button
                                                onClick={() => setMobileMenuOpen(false)}
                                                className="cursor-pointer hover:bg-accent rounded-full p-2 transition-all"
                                                aria-label="Close menu"
                                            >
                                                <X className="h-5 w-5" style={{ color: 'hsl(var(--foreground) / 0.6)' }} />
                                            </button>
                                        </div>

                                        <nav className="p-4">
                                            <ul className="space-y-1 list-none">
                                                {navItems.map((item, index) => (
                                                    <li key={index}>
                                                        <a
                                                            href={item.link}
                                                            className="block px-4 py-3.5 rounded-lg transition-all hover:bg-accent hover:pl-5 font-medium"
                                                            style={{
                                                                fontFamily: fontFamilies['body'],
                                                                color: 'hsl(var(--foreground))',
                                                            }}
                                                            onClick={() => setMobileMenuOpen(false)}
                                                        >
                                                            {item.label}
                                                        </a>
                                                    </li>
                                                ))}
                                            </ul>
                                        </nav>
                                    </div>
                                </div>
                            )}

                            {searchOpen && (
                                <div
                                    className="fixed inset-0 z-50 flex items-start justify-center pt-20"
                                    onClick={() => setSearchOpen(false)}
                                >
                                    <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />

                                    <div
                                        className="relative w-full max-w-2xl mx-4 shadow-2xl rounded-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200"
                                        style={{ backgroundColor: bgColor }}
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <div
                                            className="flex items-center gap-3 p-4 border-b"
                                            style={{ borderColor: 'hsl(var(--border, var(--foreground) / 0.1))' }}
                                        >
                                            <Search className="h-5 w-5 flex-shrink-0" style={{ color: 'hsl(var(--foreground) / 0.4)' }} />
                                            <input
                                                type="text"
                                                placeholder="Search blog posts, recipes, articles..."
                                                value={searchQuery}
                                                onChange={(e) => setSearchQuery(e.target.value)}
                                                autoFocus
                                                className="flex-1 bg-transparent border-none outline-none text-base"
                                                style={{ fontFamily: fontFamilies['body'], color: 'hsl(var(--foreground))' }}
                                            />
                                            <button
                                                onClick={() => setSearchOpen(false)}
                                                className="cursor-pointer hover:bg-accent rounded-full p-2 transition-all flex-shrink-0"
                                                aria-label="Close search"
                                            >
                                                <X className="h-5 w-5" style={{ color: 'hsl(var(--foreground) / 0.6)' }} />
                                            </button>
                                        </div>

                                        <div className="p-4 max-h-96 overflow-y-auto">
                                            {searchQuery.trim() === '' ? (
                                                <div className="text-center py-12">
                                                    <Search className="h-12 w-12 mx-auto mb-4 opacity-20" style={{ color: 'hsl(var(--foreground))' }} />
                                                    <p className="text-sm" style={{ color: 'hsl(var(--foreground) / 0.5)' }}>
                                                        Start typing to search...
                                                    </p>
                                                </div>
                                            ) : (
                                                <div className="text-center py-12">
                                                    <p className="text-sm" style={{ color: 'hsl(var(--foreground) / 0.5)' }}>
                                                        No results found for "{searchQuery}"
                                                    </p>
                                                </div>
                                            )}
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
                        className={cn("relative py-16 px-4", heroAlignClass)}
                        style={{
                            backgroundImage: props.backgroundImage
                                ? `linear-gradient(to bottom, hsl(var(--primary) / 0.1), hsl(var(--background))), url(${props.backgroundImage})`
                                : `linear-gradient(to bottom, hsl(var(--primary) / 0.1), hsl(var(--background)))`,
                            backgroundSize: 'cover',
                            backgroundPosition: 'center',
                        }}
                    >
                        {!!props.backgroundImage && (
                            <div
                                className="absolute inset-0"
                                style={{ backgroundColor: 'hsl(var(--background))', opacity: (props.overlayOpacity as number) || 0.6 }}
                            />
                        )}
                        <div className="relative z-10">
                            <h1 className="text-3xl md:text-4xl font-bold mb-4" style={{ fontFamily: 'var(--font-heading, serif)', color: 'hsl(var(--foreground))' }}>
                                {(props.title as string) || 'Welcome to Our Blog'}
                            </h1>
                            <p className={cn("text-lg max-w-2xl", heroBlockAlign)} style={{ color: 'hsl(var(--foreground) / 0.7)' }}>
                                {(props.subtitle as string) || 'Discover amazing content and stories'}
                            </p>
                            {(props.showSearch as boolean) !== false && (
                                <div className={cn("mt-6 max-w-md", heroBlockAlign)}>
                                    <div className="relative">
                                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: 'hsl(var(--foreground) / 0.6)' }} />
                                        <Input
                                            placeholder="Search..."
                                            className="pl-10 backdrop-blur"
                                            style={{ backgroundColor: 'hsl(var(--background) / 0.8)', borderColor: 'hsl(var(--border, var(--foreground) / 0.2))' }}
                                        />
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                );
            }

            case 'navigation': {
                const navItems = (props.items as { label: string; link: string }[]) || [];
                const navVertical = props.style === 'vertical';
                return (
                    <nav className={cn(
                        "flex gap-4 p-4 border-b",
                        navVertical ? "flex-col" : "flex-wrap",
                        props.alignment === 'center' && "justify-center items-center",
                        props.alignment === 'right' && "justify-end items-end"
                    )} style={{ borderColor: 'hsl(var(--border, var(--foreground) / 0.1))' }}>
                        {navItems.map((item, i) => (
                            <a
                                key={i}
                                href={item.link}
                                className="text-sm font-medium uppercase tracking-wide transition-colors"
                                style={{ color: 'hsl(var(--foreground) / 0.7)', fontFamily: 'var(--font-body, sans-serif)' }}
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
                        <div dangerouslySetInnerHTML={{ __html: (props.content as string) || '<p>Start writing your content here...</p>' }} />
                    </div>
                );
            }

            case 'image-block':
                return (
                    <figure className={cn(
                        "p-4",
                        props.alignment === 'center' && "text-center",
                        props.alignment === 'right' && "text-right"
                    )}>
                        <img
                            src={(props.src as string) || 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=800'}
                            alt={(props.alt as string) || 'Image'}
                            className={cn(
                                "rounded-lg object-cover inline-block",
                                props.size === 'small' && "max-w-xs",
                                props.size === 'medium' && "max-w-md",
                                props.size === 'large' && "max-w-2xl",
                                props.size === 'full' && "w-full"
                            )}
                        />
                        {!!props.caption && (
                            <figcaption className="mt-2 text-sm text-muted-foreground">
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
                        columns === 3 && "grid-cols-3",
                        columns === 4 && "grid-cols-2 md:grid-cols-4"
                    )}>
                        {galleryImages.map((img, i) => (
                            <div key={i} className="relative group overflow-hidden rounded-lg aspect-square">
                                <img src={img.src} alt={img.alt} className="w-full h-full object-cover transition-transform group-hover:scale-105" />
                                {(props.showOverlay as boolean) !== false && (
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent flex items-end p-4">
                                        <span className="text-white font-medium uppercase tracking-wide text-sm">{img.category}</span>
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
                return (
                    <div className={cn(
                        "grid gap-4 p-4",
                        catColumns === 2 && "grid-cols-2",
                        catColumns === 3 && "grid-cols-2 md:grid-cols-3",
                        catColumns === 4 && "grid-cols-2 md:grid-cols-4"
                    )}>
                        {categories.map((cat, i) => (
                            <a key={i} href={cat.link} className="relative group overflow-hidden rounded-lg aspect-[4/3]">
                                <img src={cat.image} alt={cat.name} className="w-full h-full object-cover transition-transform group-hover:scale-105" />
                                <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center text-center p-3">
                                    <span className="text-white text-lg font-medium uppercase tracking-wider">{cat.name}</span>
                                    {cat.description && (
                                        <span className="text-white/80 text-xs mt-1 line-clamp-2">{cat.description}</span>
                                    )}
                                </div>
                            </a>
                        ))}
                    </div>
                );
            }

            case 'blog-list': {
                const layout = (props.layout as string) || 'list';
                const posts = (props.posts as { title: string; excerpt: string; image: string; category: string; date: string }[]) || [];
                return (
                    <div className={cn(
                        "p-4",
                        layout === 'grid' && "grid grid-cols-2 gap-6",
                        layout === 'list' && "space-y-8"
                    )}>
                        {posts.map((post, i) => (
                            <article key={i} className={cn(
                                layout === 'list' && "flex gap-6",
                                layout === 'grid' && "space-y-3"
                            )}>
                                {(props.showImage as boolean) !== false && (
                                    <img
                                        src={post.image}
                                        alt={post.title}
                                        className={cn(
                                            "object-cover rounded-lg",
                                            layout === 'list' && "w-48 h-32 flex-shrink-0",
                                            layout === 'grid' && "w-full aspect-video"
                                        )}
                                    />
                                )}
                                <div className="flex-1">
                                    {(props.showCategory as boolean) !== false && (
                                        <span className="text-xs uppercase tracking-wider text-muted-foreground">{post.category}</span>
                                    )}
                                    <h3 className="text-xl font-serif font-bold text-foreground mt-1">{post.title}</h3>
                                    {(props.showExcerpt as boolean) !== false && (
                                        <p className="text-sm text-muted-foreground mt-2 line-clamp-2">{post.excerpt}</p>
                                    )}
                                    {(props.showDate as boolean) !== false && post.date && (
                                        <span className="text-xs text-muted-foreground mt-2 block">{post.date}</span>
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
                                {(props.title as string) || 'Popular Posts'}
                            </h4>
                            <ul className="space-y-2">
                                {sidebarLinks.map((item, i) => (
                                    <li key={i}>
                                        <a href={item.link} className="text-sm text-muted-foreground hover:text-foreground cursor-pointer">{item.label}</a>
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
                                <h4 className="font-semibold text-foreground">{(props.aboutTitle as string) || 'About Me'}</h4>
                                <p className="text-sm text-muted-foreground mt-1">
                                    {(props.aboutText as string) || 'A short bio about the author goes here.'}
                                </p>
                            </div>
                        )}
                    </aside>
                );
            }

            case 'newsletter':
                return (
                    <div className="p-8 md:p-12 text-center" style={{ backgroundColor: (props.backgroundColor as string) || 'hsl(var(--primary))' }}>
                        <div className="max-w-xl mx-auto">
                            {(props.showImage as boolean) && props.image ? (
                                <img src={props.image as string} alt="" className="w-24 h-24 object-cover rounded-full mx-auto mb-4" />
                            ) : null}
                            <h3 className="text-2xl font-bold mb-2" style={{ fontFamily: 'var(--font-heading, serif)', color: 'hsl(var(--primary-foreground, var(--background)))' }}>
                                {(props.title as string) || 'Sign up for email updates'}
                            </h3>
                            <p className="mb-6" style={{ color: 'hsl(var(--primary-foreground, var(--background)) / 0.8)' }}>
                                {(props.subtitle as string) || 'Get the latest recipes delivered to your inbox'}
                            </p>
                            <div className="flex gap-2 max-w-md mx-auto">
                                <Input type="email" placeholder={(props.placeholder as string) || 'Enter your email'} className="flex-1" style={{ backgroundColor: 'hsl(var(--background))' }} />
                                <Button style={{ backgroundColor: 'hsl(var(--secondary))', color: 'hsl(var(--secondary-foreground, var(--foreground)))' }}>
                                    {(props.buttonText as string) || 'Sign Up'}
                                </Button>
                            </div>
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

                const imageSizeClasses: Record<string, string> = { 'sm': 'w-16 h-16', 'md': 'w-20 h-20', 'lg': 'w-28 h-28', 'xl': 'w-36 h-36' };
                const imageShapeClasses: Record<string, string> = { 'circle': 'rounded-full', 'rounded': 'rounded-lg', 'square': 'rounded-none' };
                const nameSizeClasses: Record<string, string> = { 'sm': 'text-sm', 'base': 'text-base', 'lg': 'text-lg', 'xl': 'text-xl', '2xl': 'text-2xl' };
                const bioSizeClasses: Record<string, string> = { 'xs': 'text-xs', 'sm': 'text-sm', 'base': 'text-base', 'lg': 'text-lg' };
                const paddingClasses: Record<string, string> = { 'none': 'p-0', 'sm': 'p-3', 'md': 'p-6', 'lg': 'p-8', 'xl': 'p-12' };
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
                        style={{ backgroundColor: authorBgColor, borderColor: authorShowBorder ? authorBorderColor : 'transparent' }}
                    >
                        <div className={cn(
                            imageSizeClasses[authorImageSize],
                            imageShapeClasses[authorImageShape],
                            'bg-muted overflow-hidden flex-shrink-0',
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
                            <h4 className={cn(nameSizeClasses[authorNameSize], 'font-bold mb-2')} style={{ color: authorNameColor }}>
                                {(props.name as string) || 'Author Name'}
                            </h4>
                            <p className={cn(bioSizeClasses[authorBioSize], 'leading-relaxed')} style={{ color: authorBioColor }}>
                                {(props.bio as string) || 'A passionate food blogger sharing delicious recipes and culinary adventures.'}
                            </p>

                            {authorSocialLinks.length > 0 && (
                                <div className={cn(
                                    'flex gap-3 mt-4',
                                    authorAlignment === 'center' && 'justify-center',
                                    authorAlignment === 'right' && 'justify-end',
                                )}>
                                    {authorSocialLinks.map((link, index) => (
                                        <a key={index} href={link.url} target="_blank" rel="noopener noreferrer" className="hover:opacity-70 transition-opacity" aria-label={link.platform}>
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" style={{ color: authorNameColor }}>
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
                                    "pl-10",
                                    props.style === 'rounded' && "rounded-full",
                                    props.style === 'boxed' && "rounded-none"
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
                        "p-4 flex items-center gap-4",
                        socialAlign === 'center' && 'justify-center',
                        socialAlign === 'left' && 'justify-start',
                        socialAlign === 'right' && 'justify-end'
                    )}>
                        {socialItems.map((item, i) => {
                            const Icon = SOCIAL_ICON_MAP[item.platform] || Link2;
                            return (
                                <a key={i} href={item.url || '#'} className="text-muted-foreground hover:text-foreground transition-colors" aria-label={item.platform}>
                                    <Icon className={iconSize} />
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
                if (pageId) {
                    return <PublicComments pageId={pageId} title={commentTitle} showAvatar={showAvatar} />;
                }
                return (
                    <div className="p-4 space-y-4">
                        <h4 className="font-semibold text-foreground">{commentTitle} ({commentItems.length})</h4>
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
                                        <p className="text-sm text-muted-foreground mt-1">{comment.content}</p>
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
                                props.style === 'dashed' && "border-dashed",
                                props.style === 'dotted' && "border-dotted",
                                props.width === 'narrow' && "max-w-xs mx-auto",
                                props.width === 'medium' && "max-w-md mx-auto"
                            )}
                            style={props.color ? { borderColor: props.color as string } : undefined}
                        />
                    </div>
                );

            case 'spacer':
                return <div style={{ height: `${(props.height as number) || 40}px` }} />;

            case 'recipe-card': {
                const recipe = (props.recipe as RecipeItem) || {};
                return (
                    <article className="p-4 max-w-sm">
                        <div className="rounded-lg overflow-hidden border" style={{ backgroundColor: 'hsl(var(--background))', borderColor: 'hsl(var(--border, var(--foreground) / 0.1))' }}>
                            <img src={recipe.image} alt={recipe.title} className="w-full aspect-[4/3] object-cover" />
                            <div className="p-4 space-y-3">
                                {(props.showCategory as boolean) !== false && recipe.category && (
                                    <Badge className="text-xs uppercase" style={{ backgroundColor: 'hsl(var(--secondary))', color: 'hsl(var(--secondary-foreground, var(--foreground)))' }}>
                                        {recipe.category}
                                    </Badge>
                                )}
                                <h3 className="text-xl font-bold" style={{ fontFamily: 'var(--font-heading, serif)', color: 'hsl(var(--foreground))' }}>
                                    {recipe.title}
                                </h3>
                                {(props.showExcerpt as boolean) !== false && (
                                    <p className="text-sm line-clamp-2" style={{ color: 'hsl(var(--foreground) / 0.7)', fontFamily: 'var(--font-body, sans-serif)' }}>
                                        {recipe.excerpt}
                                    </p>
                                )}
                                {(props.showMeta as boolean) !== false && (recipe.prepTime || recipe.cookTime || recipe.servings) && (
                                    <div className="flex items-center gap-4 text-xs" style={{ color: 'hsl(var(--foreground) / 0.6)' }}>
                                        {recipe.prepTime && (
                                            <div className="flex items-center gap-1"><Clock className="h-3 w-3" />{recipe.prepTime}</div>
                                        )}
                                        {recipe.servings && (
                                            <div className="flex items-center gap-1"><Users className="h-3 w-3" />{recipe.servings}</div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </article>
                );
            }

            case 'recipe-grid': {
                const recipes = (props.recipes as RecipeItem[]) || [];
                const recipeColumns = (props.columns as number) || 3;
                return (
                    <div className={cn(
                        "grid gap-6 p-4",
                        recipeColumns === 2 && "grid-cols-2",
                        recipeColumns === 3 && "grid-cols-3",
                        recipeColumns === 4 && "grid-cols-2 md:grid-cols-4"
                    )}>
                        {recipes.slice(0, recipeColumns).map((rec, i) => (
                            <article key={i} className="rounded-lg overflow-hidden bg-card border border-border">
                                <img src={rec.image} alt={rec.title} className="w-full aspect-[4/3] object-cover" />
                                <div className="p-4 space-y-2">
                                    {(props.showCategory as boolean) !== false && rec.category && (
                                        <Badge variant="secondary" className="text-xs uppercase">{rec.category}</Badge>
                                    )}
                                    <h3 className="text-lg font-serif font-bold text-foreground">{rec.title}</h3>
                                    {(props.showExcerpt as boolean) !== false && (
                                        <p className="text-sm text-muted-foreground line-clamp-2">{rec.excerpt}</p>
                                    )}
                                    {(props.showMeta as boolean) === true && (rec.prepTime || rec.servings) && (
                                        <div className="flex items-center gap-4 text-xs text-muted-foreground pt-1">
                                            {rec.prepTime && (<span className="flex items-center gap-1"><Clock className="h-3 w-3" />{rec.prepTime}</span>)}
                                            {rec.servings && (<span className="flex items-center gap-1"><Users className="h-3 w-3" />{rec.servings}</span>)}
                                        </div>
                                    )}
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
                    <aside className="p-4 bg-muted/30 rounded-lg">
                        <h4 className="font-semibold text-foreground uppercase tracking-wide text-sm mb-4">
                            {(props.title as string) || 'Popular Recipes'}
                        </h4>
                        <ul className="space-y-3">
                            {popularRecipes.slice(0, maxItems).map((rec, i) => (
                                <li key={i} className="flex items-center gap-3 group cursor-pointer">
                                    {showThumbnails && (
                                        <img src={rec.image} alt={rec.title} className="w-12 h-12 rounded object-cover flex-shrink-0" />
                                    )}
                                    <span className="text-sm text-muted-foreground group-hover:text-foreground transition-colors">{rec.title}</span>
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
                    <footer className={cn("p-6 border-t border-border", !footerBg && "bg-card")} style={footerBg ? { backgroundColor: footerBg } : undefined}>
                        {(props.showNavigation as boolean) === true && footerNav.length > 0 && (
                            <nav className="flex flex-wrap items-center justify-center gap-4 mb-4">
                                {footerNav.map((item, i) => (
                                    <a key={i} href={item.link} className="text-sm text-muted-foreground hover:text-foreground transition-colors">{item.label}</a>
                                ))}
                            </nav>
                        )}
                        {(props.showSocialLinks as boolean) !== false && footerSocial.length > 0 && (
                            <div className="flex items-center justify-center gap-4 mb-4">
                                {footerSocial.map((item, i) => {
                                    const Icon = SOCIAL_ICON_MAP[item.platform] || Link2;
                                    return (
                                        <a key={i} href={item.url || '#'} aria-label={item.platform}>
                                            <Icon className="h-4 w-4 text-muted-foreground hover:text-foreground transition-colors" />
                                        </a>
                                    );
                                })}
                            </div>
                        )}
                        <p className="text-center text-sm text-muted-foreground">
                            {(props.copyrightText as string) || '© 2026 Blog Name. All rights reserved.'}
                        </p>
                    </footer>
                );
            }

            case 'announcement-bar':
                return (
                    <div className="py-2 px-4 text-center text-sm" style={{ backgroundColor: (props.backgroundColor as string) || 'hsl(var(--primary))', color: (props.textColor as string) || 'hsl(var(--primary-foreground))' }}>
                        {(props.showIcon as boolean) === true && (<Megaphone className="inline-block h-4 w-4 mr-2 -mt-0.5" />)}
                        <span className="mr-2">{(props.text as string) || 'Announcement text here'}</span>
                        <a href={(props.linkUrl as string) || '#'} className="underline font-medium hover:opacity-80 transition-opacity">
                            {(props.linkText as string) || 'Learn more'}
                        </a>
                    </div>
                );

            case 'category-tags': {
                const tags = (props.tags as TagItem[]) || [];
                const tagAlignment = (props.alignment as string) || 'center';
                const tagStyle = (props.style as string) || 'pills';
                const tagSpacing = (props.spacing as string) || 'normal';
                const tagGap = tagSpacing === 'compact' ? 'gap-2' : tagSpacing === 'relaxed' ? 'gap-5' : 'gap-3';

                return (
                    <div className={cn(
                        "py-6 px-4 flex flex-wrap",
                        tagGap,
                        tagAlignment === 'center' && 'justify-center',
                        tagAlignment === 'left' && 'justify-start',
                        tagAlignment === 'right' && 'justify-end'
                    )}>
                        {tags.map((tag, i) => (
                            <a
                                key={i}
                                href={tag.link}
                                className={cn(
                                    "text-sm transition-colors",
                                    tagStyle === 'pills' && "px-4 py-2 rounded-full bg-muted hover:bg-muted/80",
                                    tagStyle === 'underline' && "hover:underline",
                                    tagStyle === 'minimal' && "uppercase tracking-wide hover:text-primary"
                                )}
                                style={{ color: 'hsl(var(--foreground))', fontFamily: 'var(--font-heading, serif)' }}
                            >
                                {tag.label}
                            </a>
                        ))}
                    </div>
                );
            }

            case 'recipe-list': {
                const recipeListRecipes = (props.recipes as RecipeItem[]) || [];
                const recipeLayout = (props.layout as string) || 'list';
                const showRecipeImage = (props.showImage as boolean) !== false;
                const showRecipeExcerpt = (props.showExcerpt as boolean) !== false;
                const showRecipeCategory = (props.showCategory as boolean) !== false;
                const showRecipeDate = (props.showDate as boolean) === true;
                const imagePos = (props.imagePosition as string) || 'left';

                return (
                    <div className="space-y-8">
                        {recipeListRecipes.map((recipe, i) => (
                            <article
                                key={i}
                                className={cn(
                                    "flex gap-6",
                                    recipeLayout === 'grid' && "flex-col",
                                    imagePos === 'top' && "flex-col"
                                )}
                            >
                                {showRecipeImage && (
                                    <div className={cn(
                                        "flex-shrink-0 overflow-hidden rounded-lg",
                                        recipeLayout === 'list' && imagePos === 'left' && "w-48 h-48"
                                    )}>
                                        <img src={recipe.image} alt={recipe.title} className="w-full h-full object-cover hover:scale-105 transition-transform duration-300" />
                                    </div>
                                )}
                                <div className="flex-1 space-y-2">
                                    {showRecipeCategory && (
                                        <Badge variant="outline" className="uppercase text-xs tracking-wide" style={{ borderColor: 'hsl(var(--primary))', color: 'hsl(var(--primary))' }}>
                                            {recipe.category}
                                        </Badge>
                                    )}
                                    <h3 className="text-2xl font-bold hover:text-primary transition-colors cursor-pointer" style={{ fontFamily: 'var(--font-heading, serif)', color: 'hsl(var(--foreground))' }}>
                                        {recipe.title}
                                    </h3>
                                    {showRecipeExcerpt && (<p className="text-muted-foreground leading-relaxed">{recipe.excerpt}</p>)}
                                    {showRecipeDate && recipe.date && (<span className="block text-xs text-muted-foreground">{recipe.date}</span>)}
                                    <a href={recipe.link || '#'} className="inline-block text-sm font-medium hover:underline" style={{ color: 'hsl(var(--primary))' }}>
                                        View recipe →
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
                const paginationStyle = (props.style as string) || 'numbers';
                const showPageNums = (props.showPageNumbers as boolean) !== false;
                const maxVisible = (props.maxVisiblePages as number) || 5;

                const renderPageNumbers = () => {
                    const pages: React.ReactNode[] = [];
                    const startPage = Math.max(1, currentPage - Math.floor(maxVisible / 2));
                    const endPage = Math.min(totalPages, startPage + maxVisible - 1);

                    if (startPage > 1) {
                        pages.push(<button key="1" className="px-3 py-1 rounded hover:bg-muted">1</button>);
                        if (startPage > 2) pages.push(<span key="dots1" className="px-2">…</span>);
                    }

                    for (let i = startPage; i <= endPage; i++) {
                        pages.push(
                            <button key={i} className={cn("px-3 py-1 rounded", i === currentPage ? "bg-primary text-primary-foreground font-medium" : "hover:bg-muted")}>
                                {i}
                            </button>
                        );
                    }

                    if (endPage < totalPages) {
                        if (endPage < totalPages - 1) pages.push(<span key="dots2" className="px-2">…</span>);
                        pages.push(<button key={totalPages} className="px-3 py-1 rounded hover:bg-muted">{totalPages}</button>);
                    }

                    return pages;
                };

                return (
                    <div className="flex items-center justify-center gap-2 py-8">
                        {paginationStyle !== 'load-more' && (
                            <button className="px-4 py-2 rounded hover:bg-muted disabled:opacity-50" disabled={currentPage === 1}>Previous</button>
                        )}
                        {paginationStyle === 'numbers' && showPageNums && renderPageNumbers()}
                        {paginationStyle === 'load-more' ? (
                            <Button variant="outline">Load More</Button>
                        ) : (
                            <button className="px-4 py-2 rounded hover:bg-muted disabled:opacity-50" disabled={currentPage === totalPages}>Next Page</button>
                        )}
                    </div>
                );
            }

            case 'two-column-layout': {
                const leftWidth = (props.leftWidth as number) || 70;
                const rightWidth = (props.rightWidth as number) || 30;
                const gap = (props.gap as number) || 40;
                const leftContent = (props.leftContent as BlogComponent[]) || [];
                const rightContent = (props.rightContent as BlogComponent[]) || [];
                const reverseOnMobile = (props.reverseOnMobile as boolean) === true;
                const columnDirection = reverseOnMobile ? "flex-col-reverse lg:flex-row" : "flex-col lg:flex-row";

                return (
                    <div className={cn("flex gap-8", columnDirection)} style={{ gap: `${gap}px` }}>
                        <div style={{ flex: `0 0 ${leftWidth}%` }} className="min-w-0">
                            {leftContent.length > 0 && (
                                <div className="space-y-2">
                                    {leftContent.map((nested) => (
                                        <ComponentPreview key={nested.id} component={nested} pageId={pageId} />
                                    ))}
                                </div>
                            )}
                        </div>
                        <div style={{ flex: `0 0 ${rightWidth}%` }} className="min-w-0">
                            {rightContent.length > 0 && (
                                <div className="space-y-2">
                                    {rightContent.map((nested) => (
                                        <ComponentPreview key={nested.id} component={nested} pageId={pageId} />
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
                return (
                    <div className="px-4 py-3 space-y-2">
                        {showCat && !!props.category && (
                            <a href="#" className="inline-block text-xs uppercase tracking-widest font-medium" style={{ color: 'hsl(var(--primary))' }}>
                                {props.category as string}
                            </a>
                        )}
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            {showAuthor && !!props.author && (
                                <span className="flex items-center gap-1.5">
                                    <User className="h-4 w-4" />
                                    {(props.authorPrefix as string) ? `${props.authorPrefix} ` : ''}
                                    <span className="font-medium text-foreground">{props.author as string}</span>
                                </span>
                            )}
                            {showAuthor && showDate && !!props.date && <span>·</span>}
                            {showDate && !!props.date && (
                                <span className="flex items-center gap-1.5"><Calendar className="h-4 w-4" />{props.date as string}</span>
                            )}
                        </div>
                    </div>
                );
            }

            case 'page-header': {
                const phAlign = (props.align as string) || 'left';
                const phSize = (props.size as string) || '2xl';
                const phSizeClass: Record<string, string> = { lg: 'text-2xl', xl: 'text-3xl', '2xl': 'text-4xl', '3xl': 'text-5xl' };
                return (
                    <div className={cn("px-4 py-10", phAlign === 'center' && 'text-center', phAlign === 'right' && 'text-right')}>
                        <h1 className={cn("font-bold", phSizeClass[phSize] || 'text-4xl')} style={{ fontFamily: 'var(--font-heading, serif)', color: 'hsl(var(--foreground))' }}>
                            {(props.title as string) || 'Page Title'}
                        </h1>
                        {!!props.description && (
                            <p className="mt-3 text-lg text-muted-foreground max-w-2xl" style={{
                                marginLeft: phAlign === 'center' ? 'auto' : undefined,
                                marginRight: phAlign === 'center' ? 'auto' : phAlign === 'right' ? '0' : undefined,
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
                        {!!props.title && (
                            <h3 className="text-xl font-bold mb-4" style={{ fontFamily: 'var(--font-heading, serif)', color: 'hsl(var(--foreground))' }}>
                                {props.title as string}
                            </h3>
                        )}
                        <ul className={cn("space-y-2", ingColumns === 2 && "sm:grid sm:grid-cols-2 sm:gap-x-8 sm:space-y-0 sm:gap-y-2")}>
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

            default:
                return null;
        }
    };

    return (
        <StyledBlock style={props.style as StyleProps | undefined}>
            {renderComponent()}
        </StyledBlock>
    );
};
