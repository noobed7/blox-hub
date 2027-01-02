"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { User, Loader2, ThumbsUp } from "lucide-react";
import { COMMENT_MIN_FILL_MS, COMMENT_TRAP_FIELD } from "@/constants/commentSpamTrap";
import { Button, Input } from "./ui";
import { cn } from "./cn";
import { DEFAULT_I18N, formatDate, t, type PublicI18n } from "./i18n";

interface PublicComment {
    id: string;
    author: string;
    website?: string | null;
    content: string;
    date: string;
    parentId: string | null;
    helpful: number;
    helpfulByMe: boolean;
    replies: PublicComment[];
}

interface PublicCommentsProps {
    pageId: string;
    entryId?: string;
    title?: string;
    /** Lets visitors reply to a comment (one level deep). */
    allowReplies?: boolean;
    i18n?: PublicI18n;
    /** data-bf attributes of the block. */
    root: Record<string, string>;
}

/** One vote per browser; tapping again takes it back. */
const HelpfulButton = ({ comment, i18n }: { comment: PublicComment; i18n: PublicI18n }) => {
    const [state, setState] = useState({ count: comment.helpful ?? 0, helpful: comment.helpfulByMe ?? false });
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);

    const toggle = async () => {
        const before = state;
        setBusy(true);
        setFailed(false);
        setState({ count: before.count + (before.helpful ? -1 : 1), helpful: !before.helpful });
        try {
            const res = await fetch(`/api/public/comments/helpful?commentId=${encodeURIComponent(comment.id)}`, {
                method: before.helpful ? "DELETE" : "POST",
            });
            if (!res.ok) throw new Error("vote failed");
            const data = await res.json();
            setState({ count: data.count, helpful: data.helpful });
        } catch {
            setState(before);
            setFailed(true);
        } finally {
            setBusy(false);
        }
    };

    return (
        <>
            <button
                type="button"
                onClick={toggle}
                disabled={busy}
                aria-pressed={state.helpful}
                className={cn(
                    "inline-flex min-h-11 items-center gap-1.5 text-sm font-medium hover:underline disabled:opacity-60",
                    state.helpful ? "text-primary" : "text-muted-foreground"
                )}
            >
                <ThumbsUp className={cn("h-4 w-4", state.helpful && "fill-current")} aria-hidden="true" />
                <span>{t(i18n, "helpful")}</span>
                {state.count > 0 && <span className="tabular-nums">{state.count}</span>}
            </button>
            {failed && <p role="alert" className="w-full text-sm text-destructive">{t(i18n, "helpfulError")}</p>}
        </>
    );
};

const CommentItem = ({
    comment,
    i18n,
    onReply,
    replying,
}: {
    comment: PublicComment;
    i18n: PublicI18n;
    /** Set on top-level comments only when replies are allowed. */
    onReply?: (id: string) => void;
    replying?: boolean;
}) => (
    <div className="space-y-3">
        <div data-bf-part="card" className="flex gap-3 p-3 bg-muted/30 rounded-lg">
            <div className="w-8 h-8 rounded-full bg-muted flex-shrink-0 flex items-center justify-center">
                <User className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2">
                    {comment.website ? (
                        <a
                            href={comment.website}
                            target="_blank"
                            rel="nofollow ugc noopener noreferrer"
                            data-bf-part="meta"
                            className="text-sm font-medium underline-offset-2 hover:underline"
                        >
                            {comment.author}
                        </a>
                    ) : (
                        <span data-bf-part="meta" className="text-sm font-medium">{comment.author}</span>
                    )}
                    <span data-bf-part="meta" className="text-xs text-muted-foreground">
                        {formatDate(comment.date, i18n)}
                    </span>
                </div>
                <p data-bf-part="text" className="text-sm text-muted-foreground mt-1 whitespace-pre-line break-words">{comment.content}</p>
                <div className="mt-1 flex flex-wrap items-center gap-x-4">
                    <HelpfulButton comment={comment} i18n={i18n} />
                    {onReply && (
                        <button
                            type="button"
                            onClick={() => onReply(comment.id)}
                            aria-pressed={replying}
                            className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline"
                        >
                            {replying ? t(i18n, "cancelReply") : t(i18n, "reply")}
                        </button>
                    )}
                </div>
            </div>
        </div>
        {comment.replies?.length > 0 && (
            <div className="ml-4 sm:ml-8 space-y-3">
                {comment.replies.map((reply) => (
                    <CommentItem key={reply.id} comment={reply} i18n={i18n} />
                ))}
            </div>
        )}
    </div>
);

/**
 * Live comments for a published page. Fetches approved comments from the public
 * API (same-origin, so the tenant is resolved from the request host) and lets
 * visitors submit a new comment for moderation.
 */
export const PublicComments = ({ pageId, entryId, title, allowReplies = true, i18n = DEFAULT_I18N, root }: PublicCommentsProps) => {
    const [comments, setComments] = useState<PublicComment[]>([]);
    const [loading, setLoading] = useState(true);
    const [form, setForm] = useState({ author: "", email: "", website: "", content: "" });
    const [replyTo, setReplyTo] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    // Spam trap: a hidden field people never see, and the server's signed form timestamp.
    const trapRef = useRef<HTMLInputElement>(null);
    const tokenRef = useRef<{ value: string; receivedAt: number } | null>(null);
    const openedAt = useRef(0);

    const load = useCallback(async () => {
        try {
            const res = await fetch(`/api/public/comments?pageId=${encodeURIComponent(pageId)}${entryId ? `&entryId=${encodeURIComponent(entryId)}` : ""}`, {
                headers: { accept: "application/json" },
            });
            if (!res.ok) throw new Error("Failed to load comments");
            const data = await res.json();
            setComments(data.comments ?? []);
            if (data.formToken) tokenRef.current = { value: data.formToken, receivedAt: Date.now() };
        } catch {
            setComments([]);
        } finally {
            setLoading(false);
        }
    }, [pageId, entryId]);

    useEffect(() => {
        openedAt.current = Date.now();
        load();
    }, [load]);

    const startReply = (id: string) => {
        setReplyTo((cur) => (cur === id ? null : id));
        setTimeout(() => document.getElementById("comment-form")?.scrollIntoView({ block: "center", behavior: "smooth" }), 0);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setNotice(null);

        if (!form.author.trim() || !form.email.trim() || !form.content.trim()) {
            setError(t(i18n, "fillAll"));
            return;
        }

        setSubmitting(true);
        try {
            if (!tokenRef.current) await load();
            // On a slow connection the token can arrive well after the form did. Someone
            // who has had the form long enough waits out the rest of the minimum time.
            if (tokenRef.current && Date.now() - openedAt.current >= COMMENT_MIN_FILL_MS) {
                const wait = tokenRef.current.receivedAt + COMMENT_MIN_FILL_MS - Date.now();
                if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait + 100));
            }
            const res = await fetch("/api/public/comments", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                    pageId,
                    ...(entryId ? { entryId } : {}),
                    ...(replyTo ? { parentId: replyTo } : {}),
                    ...form,
                    formToken: tokenRef.current?.value,
                    [COMMENT_TRAP_FIELD]: trapRef.current?.value ?? "",
                }),
            });
            if (!res.ok) throw new Error("Failed to submit comment");
            setForm((f) => ({ ...f, content: "" }));
            setReplyTo(null);
            setNotice(t(i18n, "commentThanks"));
        } catch {
            setError(t(i18n, "commentError"));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div {...root} className="p-4 space-y-6">
            <h4 data-bf-part="title" className="font-semibold text-foreground">
                {title || t(i18n, "comments")} {loading ? "" : `(${comments.reduce((n, c) => n + 1 + (c.replies?.length ?? 0), 0)})`}
            </h4>

            {loading ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> {t(i18n, "loadingComments")}
                </div>
            ) : comments.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t(i18n, "beFirstToComment")}</p>
            ) : (
                <div className="space-y-3">
                    {comments.map((comment) => (
                        <CommentItem
                            key={comment.id}
                            comment={comment}
                           
                            i18n={i18n}
                            onReply={allowReplies ? startReply : undefined}
                            replying={replyTo === comment.id}
                        />
                    ))}
                </div>
            )}

            <form id="comment-form" onSubmit={handleSubmit} className="space-y-3 border-t border-border pt-4">
                <div className="flex flex-wrap items-center justify-between gap-x-3">
                    <p className="text-sm font-medium">
                        {replyTo
                            ? `${t(i18n, "replyTo")} ${comments.find((c) => c.id === replyTo)?.author ?? ""}`
                            : t(i18n, "leaveComment")}
                    </p>
                    {replyTo && (
                        <button
                            type="button"
                            onClick={() => setReplyTo(null)}
                            className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline"
                        >
                            {t(i18n, "cancelReply")}
                        </button>
                    )}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                        data-bf-part="input"
                        placeholder={t(i18n, "name")}
                        value={form.author}
                        onChange={(e) => setForm((f) => ({ ...f, author: e.target.value }))}
                    />
                    <Input
                        data-bf-part="input"
                        type="email"
                        placeholder={t(i18n, "email")}
                        value={form.email}
                        onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    />
                    <Input
                        data-bf-part="input"
                        type="text"
                        inputMode="url"
                        autoComplete="url"
                        className="sm:col-span-2"
                        placeholder={t(i18n, "website")}
                        value={form.website}
                        onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))}
                    />
                </div>
                <textarea
                    data-bf-part="input"
                    className="flex min-h-[96px] w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    placeholder={t(i18n, "yourComment")}
                    value={form.content}
                    onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
                />
                {error && <p className="text-sm text-destructive">{error}</p>}
                {notice && <p className="text-sm text-green-600">{notice}</p>}
                <Button data-bf-part="button" type="submit" disabled={submitting}>
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    {t(i18n, "postComment")}
                </Button>
                {/* Honeypot: off-screen and out of the tab order; only bots fill it. */}
                <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
                    <input
                        ref={trapRef}
                        type="text"
                        name={COMMENT_TRAP_FIELD}
                        tabIndex={-1}
                        autoComplete="off"
                        data-1p-ignore="true"
                        data-lpignore="true"
                        data-bwignore="true"
                        data-form-type="other"
                    />
                </div>
            </form>
        </div>
    );
};
