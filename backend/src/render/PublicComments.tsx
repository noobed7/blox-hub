"use client";
import { useCallback, useEffect, useState } from "react";
import { User, Loader2 } from "lucide-react";
import { Button, Input } from "./ui";
import { DEFAULT_I18N, formatDate, t, type PublicI18n } from "./i18n";

interface PublicComment {
    id: string;
    author: string;
    content: string;
    date: string;
    parentId: string | null;
    replies: PublicComment[];
}

interface PublicCommentsProps {
    pageId: string;
    entryId?: string;
    title?: string;
    showAvatar?: boolean;
    i18n?: PublicI18n;
}

const CommentItem = ({ comment, showAvatar, i18n }: { comment: PublicComment; showAvatar: boolean; i18n: PublicI18n }) => (
    <div className="space-y-3">
        <div className="flex gap-3 p-3 bg-muted/30 rounded-lg">
            {showAvatar && (
                <div className="w-8 h-8 rounded-full bg-muted flex-shrink-0 flex items-center justify-center">
                    <User className="h-4 w-4 text-muted-foreground" />
                </div>
            )}
            <div className="flex-1">
                <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{comment.author}</span>
                    <span className="text-xs text-muted-foreground">
                        {formatDate(comment.date, i18n)}
                    </span>
                </div>
                <p className="text-sm text-muted-foreground mt-1 whitespace-pre-line">{comment.content}</p>
            </div>
        </div>
        {comment.replies?.length > 0 && (
            <div className="ml-8 space-y-3">
                {comment.replies.map((reply) => (
                    <CommentItem key={reply.id} comment={reply} showAvatar={showAvatar} i18n={i18n} />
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
export const PublicComments = ({ pageId, entryId, title, showAvatar = true, i18n = DEFAULT_I18N }: PublicCommentsProps) => {
    const [comments, setComments] = useState<PublicComment[]>([]);
    const [loading, setLoading] = useState(true);
    const [form, setForm] = useState({ author: "", email: "", content: "" });
    const [submitting, setSubmitting] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        try {
            const res = await fetch(`/api/public/comments?pageId=${encodeURIComponent(pageId)}${entryId ? `&entryId=${encodeURIComponent(entryId)}` : ""}`, {
                headers: { accept: "application/json" },
            });
            if (!res.ok) throw new Error("Failed to load comments");
            const data = await res.json();
            setComments(data.comments ?? []);
        } catch {
            setComments([]);
        } finally {
            setLoading(false);
        }
    }, [pageId, entryId]);

    useEffect(() => {
        load();
    }, [load]);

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
            const res = await fetch("/api/public/comments", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ pageId, ...(entryId ? { entryId } : {}), ...form }),
            });
            if (!res.ok) throw new Error("Failed to submit comment");
            setForm({ author: "", email: "", content: "" });
            setNotice(t(i18n, "commentThanks"));
        } catch {
            setError(t(i18n, "commentError"));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="p-4 space-y-6">
            <h4 className="font-semibold text-foreground">
                {title || t(i18n, "comments")} {loading ? "" : `(${comments.length})`}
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
                        <CommentItem key={comment.id} comment={comment} showAvatar={showAvatar} i18n={i18n} />
                    ))}
                </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3 border-t border-border pt-4">
                <p className="text-sm font-medium">{t(i18n, "leaveComment")}</p>
                <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                        placeholder={t(i18n, "name")}
                        value={form.author}
                        onChange={(e) => setForm((f) => ({ ...f, author: e.target.value }))}
                    />
                    <Input
                        type="email"
                        placeholder={t(i18n, "email")}
                        value={form.email}
                        onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    />
                </div>
                <textarea
                    className="flex min-h-[96px] w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    placeholder={t(i18n, "yourComment")}
                    value={form.content}
                    onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
                />
                {error && <p className="text-sm text-destructive">{error}</p>}
                {notice && <p className="text-sm text-green-600">{notice}</p>}
                <Button type="submit" disabled={submitting}>
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    {t(i18n, "postComment")}
                </Button>
            </form>
        </div>
    );
};
