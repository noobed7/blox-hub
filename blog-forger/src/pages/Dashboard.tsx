import { Link } from "react-router-dom";
import { FileText, Mail, MessageSquare } from "lucide-react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { QuickActions } from "@/components/dashboard/QuickActions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useCollectionsList } from "@/hooks/useCollections";
import { useEntriesList } from "@/hooks/useEntries";
import { useCommentsList } from "@/hooks/useComments";
import { useContactMessages } from "@/hooks/useFeedback";
import type { CollectionRecord } from "@/lib/api/types";

const DraftsList = ({ collection }: { collection: CollectionRecord }) => {
  const { data, isLoading } = useEntriesList(collection.id, {
    status: "draft",
    limit: 5,
    orderBy: "createdOn",
    order: "desc",
  });
  const drafts = data?.entries ?? [];
  if (isLoading) return <Skeleton className="h-10 w-full" />;
  if (drafts.length === 0) return null;
  return (
    <ul className="divide-y">
      {drafts.map((entry) => (
        <li key={entry.id}>
          <Link
            to={`/collections/${collection.id}/entries/${entry.id}`}
            className="flex items-center justify-between gap-3 py-3 min-h-[44px] text-sm hover:text-primary"
          >
            <span className="truncate">{entry.title || "Untitled"}</span>
            <span className="shrink-0 text-xs text-muted-foreground">{collection.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
};

const Dashboard = () => {
  const collectionsQuery = useCollectionsList();
  const pendingQuery = useCommentsList({ status: "pending", limit: 1 });
  const messagesQuery = useContactMessages({ page: 1, limit: 1, unread: true });

  const collections = collectionsQuery.data ?? [];
  const pendingCount = pendingQuery.data?.counts.pending ?? 0;
  const unreadCount = messagesQuery.data?.unread ?? 0;

  return (
    <AdminLayout title="Home" subtitle="What needs your attention today">
      <div className="space-y-6">
        <QuickActions />

        <div className="grid gap-4 sm:grid-cols-2">
          <Link to="/comments">
            <Card className="transition-colors hover:bg-accent/40">
              <CardContent className="flex items-center gap-4 p-4 sm:p-6">
                <MessageSquare className="h-8 w-8 text-primary" />
                <div>
                  <p className="text-2xl font-bold">{pendingQuery.isLoading ? "–" : pendingCount}</p>
                  <p className="text-sm text-muted-foreground">Comments waiting for approval</p>
                </div>
              </CardContent>
            </Card>
          </Link>
          <Link to="/feedback">
            <Card className="transition-colors hover:bg-accent/40">
              <CardContent className="flex items-center gap-4 p-4 sm:p-6">
                <Mail className="h-8 w-8 text-primary" />
                <div>
                  <p className="text-2xl font-bold">{messagesQuery.isLoading ? "–" : unreadCount}</p>
                  <p className="text-sm text-muted-foreground">Unread messages</p>
                </div>
              </CardContent>
            </Card>
          </Link>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="h-4 w-4" />
              Drafts
            </CardTitle>
          </CardHeader>
          <CardContent>
            {collections.length === 0 ? (
              <p className="text-sm text-muted-foreground">No drafts yet.</p>
            ) : (
              <div className="space-y-2">
                {collections.map((c) => (
                  <DraftsList key={c.id} collection={c} />
                ))}
                <p className="text-sm text-muted-foreground">
                  Drafts are not visible on your site until you publish them.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
};

export default Dashboard;
