"use client";
import { useState } from "react";
import { Search } from "lucide-react";
import { cn } from "./cn";
import { Input } from "./ui";
import { SearchResults, useSiteSearch } from "./useSiteSearch";
import { t, type PublicI18n } from "./i18n";

interface SearchBarProps {
    placeholder?: string;
    style?: string;
    /** Drop the outer padding/centering (when placed inside another block). */
    bare?: boolean;
    i18n?: PublicI18n;
}

/** Inline search block with a live results dropdown. */
export const SearchBar = ({ placeholder, style, bare, i18n }: SearchBarProps) => {
    const [query, setQuery] = useState("");
    const { results, state, term } = useSiteSearch(query);

    return (
        <div className={bare ? "" : "p-4 max-w-md mx-auto"}>
            <form action="/search" method="get" role="search" className="relative">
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
                        style === "rounded" && "rounded-full",
                        style === "boxed" && "rounded-none"
                    )}
                />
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
