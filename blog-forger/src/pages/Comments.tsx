import { useState } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Check, X, Reply, CornerDownRight, Trash2, Loader2, ThumbsUp } from "lucide-react";
import {
  useCommentThreads,
  useDeleteComment,
  useReplyToComment,
  useUpdateCommentStatus,
} from "@/hooks/useComments";
import { ApiError, type CommentRecord, type CommentStatus } from "@/lib/api";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";

const getStatusBadge = (status: string) => {
  switch (status) {
    case "approved":
      return <Badge className="bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300">Approved</Badge>;
    case "pending":
      return <Badge className="bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300">Pending</Badge>;
    case "spam":
      return <Badge variant="destructive">Spam</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
};

const Comments = () => {
  const [statusFilter, setStatusFilter] = useState<"all" | CommentStatus>("all");
  const [replyDialogOpen, setReplyDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedComment, setSelectedComment] = useState<CommentRecord | null>(null);
  const [commentToDelete, setCommentToDelete] = useState<CommentRecord | null>(null);
  const [replyText, setReplyText] = useState("");

  const commentsQuery = useCommentThreads(statusFilter === "all" ? undefined : statusFilter);
  const updateStatus = useUpdateCommentStatus();
  const replyToComment = useReplyToComment();
  const deleteComment = useDeleteComment();

  // A new comment shifts the pages along, so the same thread can arrive twice.
  const comments = [
    ...new Map(
      (commentsQuery.data?.pages ?? []).flatMap((p) => p.comments).map((c) => [c.id, c])
    ).values(),
  ];
  const counts = commentsQuery.data?.pages[0]?.counts ?? { approved: 0, pending: 0, spam: 0 };
  const totalCount = counts.approved + counts.pending + counts.spam;

  const errorMessage =
    commentsQuery.error instanceof ApiError
      ? commentsQuery.error.status === 401
        ? "Sign in to manage your comments."
        : commentsQuery.error.message
      : commentsQuery.error instanceof Error
        ? commentsQuery.error.message
        : null;

  const handleReply = (comment: CommentRecord) => {
    setSelectedComment(comment);
    setReplyText("");
    setReplyDialogOpen(true);
  };

  const handleSubmitReply = async () => {
    if (!selectedComment || !replyText.trim()) {
      toast.error("Please write a reply before submitting");
      return;
    }
    try {
      await replyToComment.mutateAsync({ id: selectedComment.id, content: replyText.trim() });
      toast.success("Reply added successfully!");
      setReplyDialogOpen(false);
      setReplyText("");
      setSelectedComment(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add reply");
    }
  };

  const handleApprove = async (id: string) => {
    try {
      await updateStatus.mutateAsync({ id, status: "approved" });
      toast.success("Comment approved!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to approve comment");
    }
  };

  const handleMarkSpam = async (id: string) => {
    try {
      await updateStatus.mutateAsync({ id, status: "spam" });
      toast.success("Comment marked as spam");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to mark as spam");
    }
  };

  const handleDeleteClick = (comment: CommentRecord) => {
    setCommentToDelete(comment);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!commentToDelete) return;
    try {
      await deleteComment.mutateAsync(commentToDelete.id);
      toast.success("Comment deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete comment");
    } finally {
      setDeleteDialogOpen(false);
      setCommentToDelete(null);
    }
  };

  const moderationButtons = (comment: CommentRecord) => (
    <>
      <Button
        variant="outline"
        size="sm"
        className="order-first text-green-600 hover:text-green-700"
        onClick={() => handleApprove(comment.id)}
        disabled={updateStatus.isPending}
      >
        <Check className="mr-2 h-4 w-4" />
        Approve
      </Button>
      <Button
        variant="outline"
        size="sm"
        className="text-destructive hover:text-destructive"
        onClick={() => handleMarkSpam(comment.id)}
        disabled={updateStatus.isPending}
      >
        <X className="mr-2 h-4 w-4" />
        Mark as Spam
      </Button>
    </>
  );

  const helpfulCount = (comment: CommentRecord) =>
    comment.helpful > 0 && (
      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <ThumbsUp className="h-4 w-4" aria-hidden="true" />
        {comment.helpful} found this helpful
      </p>
    );

  return (
    <AdminLayout title="Comments" subtitle="Manage and moderate user comments">
      <div className="space-y-6">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
          {(
            [
              ["all", `All (${totalCount})`],
              ["pending", `Pending (${counts.pending})`],
              ["approved", `Approved (${counts.approved})`],
              ["spam", `Spam (${counts.spam})`],
            ] as const
          ).map(([key, label]) => (
            <Button
              key={key}
              size="sm"
              variant={statusFilter === key ? "default" : "outline"}
              className="shrink-0 rounded-full"
              aria-pressed={statusFilter === key}
              onClick={() => setStatusFilter(key)}
            >
              {label}
            </Button>
          ))}
        </div>

        <Card>
          <CardHeader className="p-4 sm:p-6">
            <CardTitle>
              {statusFilter === "all" ? "All Comments" : `${statusFilter.charAt(0).toUpperCase() + statusFilter.slice(1)} Comments`}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6 p-4 pt-0 sm:p-6 sm:pt-0">
            {commentsQuery.isLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-28 w-full rounded-lg" />
              ))
            ) : errorMessage ? (
              <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
                {errorMessage}
              </div>
            ) : comments.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No comments found.</p>
            ) : (
              comments.map((comment) => (
              <div key={comment.id} className="space-y-3">
                <div className="flex gap-3 rounded-lg border p-3 sm:gap-4 sm:p-4">
                  <Avatar className="hidden h-10 w-10 shrink-0 sm:flex">
                    <AvatarFallback className="bg-secondary text-secondary-foreground">
                      {comment.author.split(" ").map((n) => n[0]).join("")}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium">{comment.author}</p>
                        <p className="text-sm text-muted-foreground break-words">
                          {comment.email || "No email"} • {formatDistanceToNow(new Date(comment.date), { addSuffix: true })}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          On: <span className="text-foreground">{comment.postTitle}</span>
                        </p>
                      </div>
                      {getStatusBadge(comment.status)}
                    </div>
                    <p className="text-sm break-words">{comment.content}</p>
                    {helpfulCount(comment)}
                    <div className="flex flex-wrap gap-2 pt-2">
                      <Button variant="outline" size="sm" onClick={() => handleReply(comment)}>
                        <Reply className="mr-2 h-4 w-4" />
                        Reply
                      </Button>
                      {comment.status === "pending" && moderationButtons(comment)}
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        onClick={() => handleDeleteClick(comment)}
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Replies */}
                {comment.replies && comment.replies.map((reply) => (
                  <div key={reply.id} className="ml-4 sm:ml-14 flex gap-3 sm:gap-4 rounded-lg border border-dashed bg-accent/30 p-3 sm:p-4">
                    <CornerDownRight className="h-4 w-4 text-muted-foreground shrink-0 mt-1" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-sm">{reply.author}</p>
                        {reply.isAdmin ? (
                          <Badge variant="secondary" className="text-xs">Admin</Badge>
                        ) : (
                          getStatusBadge(reply.status)
                        )}
                        <span className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(reply.date), { addSuffix: true })}
                        </span>
                      </div>
                      {!reply.isAdmin && (
                        <p className="text-sm text-muted-foreground break-words">{reply.email || "No email"}</p>
                      )}
                      <p className="text-sm mt-1 break-words">{reply.content}</p>
                      {helpfulCount(reply)}
                      <div className="flex flex-wrap gap-2 pt-2">
                        {!reply.isAdmin && reply.status === "pending" && moderationButtons(reply)}
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => handleDeleteClick(reply)}
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Delete
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              ))
            )}
            {commentsQuery.hasNextPage && (
              <Button
                variant="outline"
                className="min-h-11 w-full"
                onClick={() => commentsQuery.fetchNextPage()}
                disabled={commentsQuery.isFetchingNextPage}
              >
                {commentsQuery.isFetchingNextPage && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Load more
              </Button>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={replyDialogOpen} onOpenChange={setReplyDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reply to Comment</DialogTitle>
            <DialogDescription>
              Reply to {selectedComment?.author}'s comment on "{selectedComment?.postTitle}"
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="rounded-lg bg-accent/50 p-3 mb-4">
              <p className="text-sm italic">"{selectedComment?.content}"</p>
            </div>
            <Textarea
              placeholder="Write your reply..."
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              rows={4}
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setReplyDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmitReply} disabled={replyToComment.isPending}>
              {replyToComment.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                "Submit Reply"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Comment?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this comment from <strong>{commentToDelete?.author}</strong>?
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {commentToDelete && (
            <div className="rounded-lg bg-muted p-3 my-2">
              <p className="text-sm italic line-clamp-3">"{commentToDelete.content}"</p>
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteComment.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDeleteConfirm();
              }}
              disabled={deleteComment.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteComment.isPending ? "Deleting..." : "Delete Comment"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
};

export default Comments;
