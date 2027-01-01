"use client";
import { useState } from "react";
import { Search } from "lucide-react";
import { cn } from "./cn";
import { Input } from "./ui";
import { SearchResults, useSiteSearch } from "./useSiteSearch";
import { t, type PublicI18n } from "./i18n";

interface SearchBarProps {
    placeholder?: string;
    variant?: string;
    /** Drop the outer padding/centering (when placed inside another block). */
    bare?: boolean;
    i18n?: PublicI18n;
    /** Adds a submit button with this label next to the field. */
    buttonText?: string;
    buttonColor?: string;
    buttonTextColor?: string;
}

/** Inline search block with a live results dropdown. */
export const SearchBar = ({ placeholder, variant, bare, i18n, buttonText, buttonColor, buttonTextColor }: SearchBarProps) => {
    const [query, setQuery] = useState("");
    const { results, state, term } = useSiteSearch(query);

    return (
        <div className={bare ? "" : "p-4 max-w-md mx-auto"}>
            <form action="/search" method="get" role="search" className={cn("relative", buttonText && "flex items-stretch gap-2")}>
                <div className={cn("relative", buttonText && "min-w-0 flex-1")}>
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                    type="search"
                    name="q"
                    enterKeyHint="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={placeholder || t(i18n, "searchPlaceholder")}
                    maxLength={100}
                    className={cn(
                        "pl-10 h-11 text-base",
                        variant === "rounded" && "rounded-full",
                        variant === "boxed" && "rounded-none"
                    )}
                />
                </div>
                {buttonText && (
                    <button
                        type="submit"
                        className="inline-flex h-11 flex-shrink-0 items-center justify-center px-4 text-sm font-medium uppercase tracking-wide transition-opacity hover:opacity-90"
                        style={{
                            backgroundColor: buttonColor || 'hsl(var(--primary))',
                            color: buttonTextColor || 'hsl(var(--primary-foreground, var(--background)))',
                            fontFamily: 'var(--font-ui, sans-serif)',
                            borderRadius: variant === 'rounded' ? 9999 : variant === 'boxed' ? 0 : undefined,
                        }}
                    >
                        {buttonText}
                    </button>
                )}
            </form>
            {term !== "" && (
                <div
                    className="mt-2 max-h-80 overflow-y-auto rounded-lg border p-2"
                    style={{ backgroundColor: 'hsl(var(--background))', borderColor: 'hsl(var(--border, var(--foreground) / 0.1))' }}
                >
                    <SearchResults results={results} state={state} term={term} i18n={i18n} />
                </div>
            )}
        </div>
    );
};
