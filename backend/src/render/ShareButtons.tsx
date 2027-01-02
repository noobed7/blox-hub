"use client";

import { useEffect, useState } from "react";
import { Check, Link2, Share2 } from "lucide-react";
import { SocialIcon } from "./SocialIcon";
import { cn } from "./cn";

export interface ShareLabels {
    title: string;
    x: string;
    facebook: string;
    copy: string;
    copied: string;
    share: string;
}

/**
 * "Share this:" row: X, Facebook, copy link and (where the device has one) the
 * native share sheet. The page address is read in the browser after load, so the
 * server and first client render match.
 */
export const ShareButtons = ({
    labels,
    showX = true,
    showFacebook = true,
    showCopy = true,
    showNative = true,
    root,
}: {
    labels: ShareLabels;
    showX?: boolean;
    showFacebook?: boolean;
    showCopy?: boolean;
    showNative?: boolean;
    root: Record<string, string>;
}) => {
    const [url, setUrl] = useState("");
    const [pageTitle, setPageTitle] = useState("");
    const [canShare, setCanShare] = useState(false);
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        setUrl(window.location.href);
        setPageTitle(document.title);
        setCanShare(typeof navigator.share === "function");
    }, []);

    const enc = encodeURIComponent;
    const item = "inline-flex min-h-11 items-center gap-2 rounded-md border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted";

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            /* clipboard unavailable */
        }
    };

    return (
        <div {...root} className="px-4 py-4">
            {!!labels.title && <p data-bf-part="title" className="mb-3 text-sm font-semibold text-foreground">{labels.title}</p>}
            <div className="flex flex-wrap gap-2">
                {showX && (
                    <a
                        data-bf-part="button"
                        href={url ? `https://twitter.com/intent/tweet?url=${enc(url)}&text=${enc(pageTitle)}` : "#"}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={item}
                        aria-label={labels.x}
                    >
                        <SocialIcon platform="X" className="h-4 w-4" />
                        X
                    </a>
                )}
                {showFacebook && (
                    <a
                        data-bf-part="button"
                        href={url ? `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}` : "#"}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={item}
                        aria-label={labels.facebook}
                    >
                        <SocialIcon platform="Facebook" className="h-4 w-4" />
                        Facebook
                    </a>
                )}
                {showCopy && (
                    <button data-bf-part="button" type="button" onClick={copy} className={cn(item)} aria-live="polite">
                        {copied ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
                        {copied ? labels.copied : labels.copy}
                    </button>
                )}
                {showNative && canShare && (
                    <button
                        data-bf-part="button"
                        type="button"
                        onClick={() => navigator.share({ url, title: pageTitle }).catch(() => undefined)}
                        className={item}
                    >
                        <Share2 className="h-4 w-4" />
                        {labels.share}
                    </button>
                )}
            </div>
        </div>
    );
};
