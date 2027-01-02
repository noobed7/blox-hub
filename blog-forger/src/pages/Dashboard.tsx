import { Link } from "react-router-dom";
import { ExternalLink, FileText, Mail, MessageSquare, Plus } from "lucide-react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useCollectionsList } from "@/hooks/useCollections";
import { useEntriesList } from "@/hooks/useEntries";
import { useCommentsList } from "@/hooks/useComments";
import { useContactMessages } from "@/hooks/useFeedback";
import { useSiteUrl } from "@/hooks/useSiteUrl";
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
  const { siteUrl } = useSiteUrl();

  const collections = collectionsQuery.data ?? [];
  const pendingCount = pendingQuery.data?.counts.pending ?? 0;
  const unreadCount = messagesQuery.data?.unread ?? 0;

  return (
    <AdminLayout title="Home" subtitle="What needs your attention today">
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap [&>a]:w-full sm:[&>a]:w-auto [&>button]:w-full sm:[&>button]:w-auto">
          {collectionsQuery.isLoading ? (
            <Skeleton className="h-10 w-40" />
          ) : collections.length === 0 ? (
            <Button asChild size="lg">
              <Link to="/collections">
                <Plus className="mr-2 h-4 w-4" />
                Set up your recipes
              </Link>
            </Button>
          ) : (
            collections.map((c) => (
              <Button asChild key={c.id} size="lg">
                <Link to={`/collections/${c.id}/entries/new`}>
                  <Plus className="mr-2 h-4 w-4" />
                  New {c.name.toLowerCase()}
                </Link>
              </Button>
            ))
          )}
          <Button variant="outline" asChild>
            <a href={siteUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="mr-2 h-4 w-4" />
              View site
            </a>
          </Button>
        </div>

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
