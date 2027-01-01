"use client";

import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { cn } from "./cn";

export interface LikeLabels {
    like: string;
    liked: string;
    error: string;
}

/**
 * "Like" button with a count. No login: the server remembers one like per
 * browser (cookie) and rate limits writes. The count loads after first paint so
 * the server and client HTML always match.
 */
export const LikeButton = ({
    pageId,
    entryId,
    labels,
    root,
}: {
    pageId?: string;
    entryId?: string;
    labels: LikeLabels;
    root: Record<string, string>;
}) => {
    const [state, setState] = useState<{ count: number; liked: boolean } | null>(null);
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);
    const query = entryId ? `entryId=${encodeURIComponent(entryId)}` : `pageId=${encodeURIComponent(pageId ?? "")}`;
    const url = `/api/public/likes?${query}`;

    useEffect(() => {
        let alive = true;
        fetch(url, { headers: { accept: "application/json" } })
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => alive && data && setState({ count: data.count, liked: data.liked }))
            .catch(() => undefined);
        return () => {
            alive = false;
        };
    }, [url]);

    const toggle = async () => {
        if (!state || busy) return;
        setBusy(true);
        setFailed(false);
        const before = state;
        setState({ count: before.count + (before.liked ? -1 : 1), liked: !before.liked });
        try {
            const res = await fetch(url, { method: before.liked ? "DELETE" : "POST" });
            if (!res.ok) throw new Error("like failed");
            const data = await res.json();
            setState({ count: data.count, liked: data.liked });
        } catch {
            setState(before);
            setFailed(true);
        } finally {
            setBusy(false);
        }
    };

    const liked = state?.liked ?? false;
    return (
        <div {...root} className="px-4 py-2">
            <button
                data-bf-part="button"
                type="button"
                onClick={toggle}
                disabled={!state || busy}
                aria-pressed={liked}
                className={cn(
                    "inline-flex min-h-11 items-center gap-2 rounded-md border border-border px-4 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-60",
                    liked ? "text-primary" : "text-foreground"
                )}
            >
                <Heart className={cn("h-4 w-4", liked && "fill-current")} aria-hidden="true" />
                <span>{liked ? labels.liked : labels.like}</span>
                <span className="tabular-nums" aria-label={state ? String(state.count) : undefined}>
                    {state ? state.count : ""}
                </span>
            </button>
            {failed && <p role="alert" className="mt-2 text-sm text-destructive">{labels.error}</p>}
        </div>
    );
};
