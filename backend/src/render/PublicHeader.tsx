"use client";
/* eslint-disable @next/next/no-img-element */
import { useState, useEffect } from "react";
import { Menu, Search, X } from "lucide-react";
import { cn } from "./cn";
import { SearchResults, useSiteSearch } from "./useSiteSearch";
import { t, type PublicI18n } from "./i18n";

interface PublicHeaderProps {
    props: Record<string, unknown>;
    i18n?: PublicI18n;
}

/**
 * Interactive site header (mobile menu + search overlay). Split out from the
 * otherwise server-rendered ComponentPreview so only this small piece ships to
 * the browser as a client component.
 */
export const PublicHeader = ({ props, i18n }: PublicHeaderProps) => {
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

    const titleSize = (props.titleSize as string) || 'xl';
    const titleFont = (props.titleFont as string) || 'heading';
    const titleColor = (props.titleColor as string) || 'hsl(var(--foreground))';
    const titleAlign = (props.titleAlign as string) || 'left';
    const logoSize = (props.logoSize as string) || 'md';
    const bgColor = (props.backgroundColor as string) || 'hsl(var(--background))';
    const showMenu = (props.showMenu as boolean) ?? true;
    const showSearch = (props.showSearch as boolean) ?? true;
    const sticky = (props.sticky as boolean) ?? false;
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
                {(hasMenu || reserveSides) && (
                <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center">
                    {hasMenu && (
                        <button
                            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                            className="flex h-11 w-11 cursor-pointer items-center justify-center hover:opacity-70 transition-opacity"
                            aria-label={t(i18n, "openMenu")}
                        >
                            <Menu className="h-5 w-5" style={{ color: 'hsl(var(--foreground) / 0.6)' }} />
                        </button>
                    )}
                </div>
                )}

                <div
                    className={`flex flex-1 items-center gap-3 min-w-0 px-2 ${alignClasses[titleAlign]}`}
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
                            className={`${sizeClasses[titleSize]} font-bold truncate`}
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

                {(showSearch || reserveSides) && (
                <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center">
                    {showSearch && (
                        <button
                            onClick={() => setSearchOpen(true)}
                            className="flex h-11 w-11 cursor-pointer items-center justify-center hover:opacity-70 transition-opacity"
                            aria-label={t(i18n, "openSearch")}
                        >
                            <Search className="h-5 w-5" style={{ color: 'hsl(var(--foreground) / 0.6)' }} />
                        </button>
                    )}
                </div>
                )}
            </header>

            {mobileMenuOpen && navItems.length > 0 && (
                <div
                    className="fixed inset-0 z-50"
                    onClick={() => setMobileMenuOpen(false)}
                >
                    <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />

                    <div
                        className="absolute left-0 top-0 bottom-0 w-80 max-w-[85vw] overflow-y-auto shadow-2xl animate-in slide-in-from-left duration-300"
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
                                {t(i18n, "menu")}
                            </span>
                            <button
                                onClick={() => setMobileMenuOpen(false)}
                                className="flex h-11 w-11 cursor-pointer items-center justify-center hover:bg-accent rounded-full transition-all"
                                aria-label={t(i18n, "closeMenu")}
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
                                            className="flex min-h-12 items-center px-4 py-3 rounded-lg transition-all hover:bg-accent hover:pl-5 font-medium"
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
                    className="fixed inset-0 z-50 flex items-start justify-center pt-4 sm:pt-20"
                    onClick={() => setSearchOpen(false)}
                >
                    <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />

                    <div
                        className="relative w-full max-w-2xl mx-3 shadow-2xl rounded-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200"
                        style={{ backgroundColor: bgColor }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <form action="/search" method="get" role="search"
                            className="flex items-center gap-3 p-4 border-b"
                            style={{ borderColor: 'hsl(var(--border, var(--foreground) / 0.1))' }}
                        >
                            <Search className="h-5 w-5 flex-shrink-0" style={{ color: 'hsl(var(--foreground) / 0.4)' }} />
                            <input
                                type="search"
                                name="q"
                                enterKeyHint="search"
                                maxLength={100}
                                placeholder={t(i18n, "searchPlaceholder")}
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                autoFocus
                                className="flex-1 bg-transparent border-none outline-none text-base"
                                style={{ fontFamily: fontFamilies['body'], color: 'hsl(var(--foreground))' }}
                            />
                            <button
                                type="button"
                                onClick={() => setSearchOpen(false)}
                                className="flex h-11 w-11 cursor-pointer items-center justify-center hover:bg-accent rounded-full transition-all flex-shrink-0"
                                aria-label={t(i18n, "closeSearch")}
                            >
                                <X className="h-5 w-5" style={{ color: 'hsl(var(--foreground) / 0.6)' }} />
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
