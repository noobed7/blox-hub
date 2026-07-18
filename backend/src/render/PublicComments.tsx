"use client";
import { useCallback, useEffect, useState } from "react";
import { User, Loader2 } from "lucide-react";
import { Button, Input } from "./ui";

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
    title?: string;
    showAvatar?: boolean;
}

const CommentItem = ({ comment, showAvatar }: { comment: PublicComment; showAvatar: boolean }) => (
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
                        {new Date(comment.date).toLocaleDateString()}
                    </span>
                </div>
                <p className="text-sm text-muted-foreground mt-1 whitespace-pre-line">{comment.content}</p>
            </div>
        </div>
        {comment.replies?.length > 0 && (
            <div className="ml-8 space-y-3">
                {comment.replies.map((reply) => (
                    <CommentItem key={reply.id} comment={reply} showAvatar={showAvatar} />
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
export const PublicComments = ({ pageId, title = "Comments", showAvatar = true }: PublicCommentsProps) => {
    const [comments, setComments] = useState<PublicComment[]>([]);
    const [loading, setLoading] = useState(true);
    const [form, setForm] = useState({ author: "", email: "", content: "" });
    const [submitting, setSubmitting] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        try {
            const res = await fetch(`/api/public/comments?pageId=${encodeURIComponent(pageId)}`, {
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
    }, [pageId]);

    useEffect(() => {
        load();
    }, [load]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setNotice(null);

        if (!form.author.trim() || !form.email.trim() || !form.content.trim()) {
            setError("Please fill in your name, email and comment.");
            return;
        }

        setSubmitting(true);
        try {
            const res = await fetch("/api/public/comments", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ pageId, ...form }),
            });
            if (!res.ok) throw new Error("Failed to submit comment");
            setForm({ author: "", email: "", content: "" });
            setNotice("Thanks! Your comment was submitted and is awaiting moderation.");
        } catch {
            setError("Something went wrong. Please try again.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="p-4 space-y-6">
            <h4 className="font-semibold text-foreground">
                {title} {loading ? "" : `(${comments.length})`}
            </h4>

            {loading ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> Loading comments…
                </div>
            ) : comments.length === 0 ? (
                <p className="text-sm text-muted-foreground">Be the first to comment.</p>
            ) : (
                <div className="space-y-3">
                    {comments.map((comment) => (
                        <CommentItem key={comment.id} comment={comment} showAvatar={showAvatar} />
                    ))}
                </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3 border-t border-border pt-4">
                <p className="text-sm font-medium">Leave a comment</p>
                <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                        placeholder="Name"
                        value={form.author}
                        onChange={(e) => setForm((f) => ({ ...f, author: e.target.value }))}
                    />
                    <Input
                        type="email"
                        placeholder="Email"
                        value={form.email}
                        onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    />
                </div>
                <textarea
                    className="flex min-h-[96px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    placeholder="Your comment"
                    value={form.content}
                    onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
                />
                {error && <p className="text-sm text-destructive">{error}</p>}
                {notice && <p className="text-sm text-green-600">{notice}</p>}
                <Button type="submit" disabled={submitting}>
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    Post comment
                </Button>
            </form>
        </div>
    );
};
