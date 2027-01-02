"use client";
import { useState } from "react";
import { Search } from "lucide-react";
import { cn } from "./cn";
import { Input } from "./ui";
import { SearchResults, useSiteSearch } from "./useSiteSearch";
import { t, type PublicI18n } from "./i18n";

interface SearchBarProps {
    placeholder?: string;
    /** Drop the outer padding/centering (when placed inside another block). */
    bare?: boolean;
    i18n?: PublicI18n;
    /** Adds a submit button with this label next to the field. */
    buttonText?: string;
    /** data-bf attributes when this is a block of its own. */
    root?: Record<string, string>;
}

/** Inline search block with a live results dropdown. */
export const SearchBar = ({ placeholder, bare, i18n, buttonText, root }: SearchBarProps) => {
    const [query, setQuery] = useState("");
    const { results, state, term } = useSiteSearch(query);

    return (
        <div {...root} className={bare ? "" : "p-4 max-w-md mx-auto"}>
            <form action="/search" method="get" role="search" className={cn("relative", buttonText && "flex items-stretch gap-2")}>
                <div className={cn("relative", buttonText && "min-w-0 flex-1")}>
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                    data-bf-part="input"
                    type="search"
                    name="q"
                    enterKeyHint="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={placeholder || t(i18n, "searchPlaceholder")}
                    maxLength={100}
                    className="pl-10 h-11 text-base"
                />
                </div>
                {buttonText && (
                    <button
                        data-bf-part="button"
                        type="submit"
                        className="inline-flex h-11 flex-shrink-0 items-center justify-center px-4 text-sm font-medium font-ui uppercase tracking-wide bg-primary text-primary-foreground transition-opacity hover:opacity-90"
                    >
                        {buttonText}
                    </button>
                )}
            </form>
            {term !== "" && (
                <div
                    className="mt-2 max-h-80 overflow-y-auto rounded-lg border border-border bg-background p-2"
                >
                    <SearchResults results={results} state={state} term={term} i18n={i18n} />
                </div>
            )}
        </div>
    );
};
