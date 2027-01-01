"use client";
import { useEffect, useState } from "react";
import { t, type PublicI18n } from "./i18n";

export interface SearchResult {
    title: string;
    excerpt: string | null;
    slug: string;
    url: string;
}

export type SearchState = "idle" | "loading" | "done" | "error";

const DEBOUNCE_MS = 300;
const MIN_LENGTH = 2;

/** Debounced tenant-scoped search against /api/public/search (same origin). */
export const useSiteSearch = (query: string) => {
    const [results, setResults] = useState<SearchResult[]>([]);
    const [state, setState] = useState<SearchState>("idle");
    const term = query.trim();

    useEffect(() => {
        if ([...term].length < MIN_LENGTH) {
            setResults([]);
            setState("idle");
            return;
        }
        setState("loading");
        const controller = new AbortController();
        const timer = setTimeout(async () => {
            try {
                const res = await fetch(`/api/public/search?q=${encodeURIComponent(term)}`, {
                    signal: controller.signal,
                });
                if (!res.ok) throw new Error(String(res.status));
                const data = (await res.json()) as { results: SearchResult[] };
                setResults(data.results);
                setState("done");
            } catch (e) {
                if ((e as Error).name === "AbortError") return;
                setResults([]);
                setState("error");
            }
        }, DEBOUNCE_MS);
        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [term]);

    return { results, state, term };
};

interface SearchResultsProps {
    results: SearchResult[];
    state: SearchState;
    term: string;
    onNavigate?: () => void;
    i18n?: PublicI18n;
}

export const SearchResults = ({ results, state, term, onNavigate, i18n }: SearchResultsProps) => {
    const muted = { color: 'hsl(var(--foreground) / 0.5)' };
    if (state === "idle") {
        return (
            <p className="text-sm text-center py-6" style={muted}>
                {t(i18n, term ? "searchShort" : "searchStart")}
            </p>
        );
    }
    if (state === "loading") {
        return <p className="text-sm text-center py-6" style={muted} role="status">{t(i18n, "searching")}</p>;
    }
    if (state === "error") {
        return <p className="text-sm text-center py-6" style={muted}>{t(i18n, "searchError")}</p>;
    }
    if (results.length === 0) {
        return <p className="text-sm text-center py-6" style={muted}>{t(i18n, "searchEmpty")} &quot;{term}&quot;</p>;
    }
    return (
        <ul className="list-none space-y-1">
            {results.map((r) => (
                <li key={r.url}>
                    <a
                        href={r.url}
                        onClick={onNavigate}
                        className="block rounded-lg px-3 py-2 hover:bg-accent transition-colors"
                        style={{ color: 'hsl(var(--foreground))' }}
                    >
                        <span className="block font-medium">{r.title}</span>
                        {r.excerpt && (
                            <span className="block text-sm line-clamp-2" style={muted}>{r.excerpt}</span>
                        )}
                    </a>
                </li>
            ))}
        </ul>
    );
};
