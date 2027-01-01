"use client";
/* eslint-disable @next/next/no-img-element */
import { useState, useEffect } from "react";
import { Menu, Search, X } from "lucide-react";
import { cn } from "./cn";
import { SearchResults, useSiteSearch } from "./useSiteSearch";
import { t, type PublicI18n } from "./i18n";
import { safeHref } from "./links";

interface PublicHeaderProps {
    props: Record<string, unknown>;
    i18n?: PublicI18n;
    /** data-bf attributes of the block, for the compiled styles. */
    root: Record<string, string>;
}

/**
 * Interactive site header (mobile menu + search overlay). Split out from the
 * otherwise server-rendered ComponentPreview so only this small piece ships to
 * the browser as a client component.
 */
export const PublicHeader = ({ props, i18n, root }: PublicHeaderProps) => {
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const search = useSiteSearch(searchOpen ? searchQuery : '');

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

    const titleAlign = (props.titleAlign as string) || 'left';
    const titleWrap = (props.titleWrap as boolean) === true;
    // Where the logo and title link to; unset or unsafe values mean the home page.
    const titleLink = safeHref(props.titleLink);
    const logoSize = (props.logoSize as string) || 'md';
    const showMenu = (props.showMenu as boolean) ?? true;
    const showSearch = (props.showSearch as boolean) ?? true;
    const sticky = (props.sticky as boolean) ?? false;
    const navItems = (props.navItems as { label: string; link: string }[]) || [];
    const hasMenu = showMenu && navItems.length > 0;
    // Keep equal-width side slots when the title is centred so it stays centred.
    const reserveSides = titleAlign === 'center';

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

    // Overlays are outside <header>; this carries the block's scope to them.
    const scope = { "data-bf-type": root["data-bf-type"], "data-bf-id": root["data-bf-id"], className: "contents" };

    return (
        <>
            <header
                {...root}
                className={cn("flex items-center gap-2 px-2 py-2 min-h-14 border-b border-border bg-background relative", sticky && "sticky top-0 z-30")}
            >
                {(hasMenu || reserveSides) && (
                <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center">
                    {hasMenu && (
                        <button
                            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                            className="flex h-11 w-11 cursor-pointer items-center justify-center hover:opacity-70 transition-opacity"
                            aria-label={t(i18n, "openMenu")}
                        >
                            <Menu data-bf-part="icon" className="h-5 w-5 text-foreground/60" />
                        </button>
                    )}
                </div>
                )}

                <div
                    className={`flex flex-1 items-center gap-3 min-w-0 px-2 ${alignClasses[titleAlign]}`}
                >
                    {!!props.logo && (
                        <a href={titleLink} className="flex flex-shrink-0 items-center" aria-label={(props.title as string) || 'Logo'}>
                            <img
                                src={props.logo as string}
                                alt={(props.title as string) || 'Logo'}
                                className={`${logoSizes[logoSize]} w-auto object-contain flex-shrink-0`}
                            />
                        </a>
                    )}
                    {!!props.title && (
                        <a
                            data-bf-part="title"
                            href={titleLink}
                            className={cn("min-w-0 text-xl font-bold font-heading text-foreground", titleWrap ? "break-words" : "truncate", titleWrap && titleAlign === 'center' && "text-center")}
                        >
                            {props.title as string}
                        </a>
                    )}
                    {!props.logo && !props.title && (
                        <span data-bf-part="title" className="text-xl font-bold font-heading text-muted-foreground">
                            Blog Title
                        </span>
                    )}
                </div>

                {(showSearch || reserveSides) && (
                <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center">
                    {showSearch && (
                        <button
                            onClick={() => setSearchOpen(true)}
                            className="flex h-11 w-11 cursor-pointer items-center justify-center hover:opacity-70 transition-opacity"
                            aria-label={t(i18n, "openSearch")}
                        >
                            <Search data-bf-part="icon" className="h-5 w-5 text-foreground/60" />
                        </button>
                    )}
                </div>
                )}
            </header>

            {mobileMenuOpen && navItems.length > 0 && (
                // Full-screen menu with large serif links, as on the real blog's phone menu.
                <div {...scope}>
                <div
                    data-bf-part="menu"
                    className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-background"
                    role="dialog"
                    aria-modal="true"
                    aria-label={t(i18n, "menu")}
                >
                    <div className="flex h-14 items-center justify-end px-2">
                        <button
                            onClick={() => setMobileMenuOpen(false)}
                            className="flex h-11 w-11 cursor-pointer items-center justify-center hover:opacity-70 transition-opacity"
                            aria-label={t(i18n, "closeMenu")}
                        >
                            <X data-bf-part="icon" className="h-6 w-6 text-foreground" />
                        </button>
                    </div>
                    <nav className="px-6 pb-10 pt-4">
                        <ul className="list-none space-y-2">
                            {navItems.map((item, index) => (
                                <li key={index}>
                                    <a
                                        data-bf-part="link"
                                        href={item.link}
                                        className="flex min-h-12 items-center py-2 text-4xl leading-tight font-heading text-foreground hover:opacity-70 transition-opacity"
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
                    className="fixed inset-0 z-50 flex items-start justify-center pt-4 sm:pt-20"
                    onClick={() => setSearchOpen(false)}
                >
                    <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />

                    <div
                        className="relative w-full max-w-2xl mx-3 shadow-2xl rounded-lg overflow-hidden bg-background animate-in fade-in zoom-in-95 duration-200"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <form action="/search" method="get" role="search"
                            className="flex items-center gap-3 p-4 border-b border-border"
                        >
                            <Search className="h-5 w-5 flex-shrink-0 text-foreground/40" />
                            <input
                                type="search"
                                name="q"
                                enterKeyHint="search"
                                maxLength={100}
                                placeholder={t(i18n, "searchPlaceholder")}
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                autoFocus
                                className="flex-1 bg-transparent border-none outline-none text-base font-body text-foreground"
                            />
                            <button
                                type="button"
                                onClick={() => setSearchOpen(false)}
                                className="flex h-11 w-11 cursor-pointer items-center justify-center hover:bg-accent rounded-full transition-all flex-shrink-0"
                                aria-label={t(i18n, "closeSearch")}
                            >
                                <X className="h-5 w-5 text-foreground/60" />
                            </button>
                        </form>

                        <div className="p-4 max-h-[70vh] overflow-y-auto">
                            <SearchResults
                                results={search.results}
                                state={search.state}
                                term={search.term}
                                onNavigate={() => setSearchOpen(false)}
                                i18n={i18n}
                            />
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};
