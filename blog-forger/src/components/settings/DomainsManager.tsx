import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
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
import { Plus, Trash2, Globe, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  useCreateDomain,
  useDeleteDomain,
  useDomainsList,
} from "@/hooks/useDomains";
import { ApiError, type DomainRecord } from "@/lib/api";

const formatDate = (value: string) => new Date(value).toLocaleDateString();

export const DomainsManager = () => {
  const domainsQuery = useDomainsList();
  const createDomain = useCreateDomain();
  const deleteDomain = useDeleteDomain();

  const [newDomain, setNewDomain] = useState("");
  const [isPrimary, setIsPrimary] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<DomainRecord | null>(null);

  const errorMessage =
    domainsQuery.error instanceof ApiError
      ? domainsQuery.error.status === 401
        ? "Sign in to manage your domains."
        : domainsQuery.error.message
      : domainsQuery.error instanceof Error
        ? domainsQuery.error.message
        : null;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newDomain.trim();
    if (!trimmed) {
      toast.error("Enter a domain to add");
      return;
    }
    try {
      await createDomain.mutateAsync({ domain: trimmed, isPrimary });
      toast.success(`Added ${trimmed}`);
      setNewDomain("");
      setIsPrimary(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add domain");
    }
  };

  const handleDeleteConfirmed = async () => {
    if (!pendingDelete) return;
    try {
      await deleteDomain.mutateAsync(pendingDelete.id);
      toast.success(`Removed ${pendingDelete.domain}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove domain");
    } finally {
      setPendingDelete(null);
    }
  };

  const domains = domainsQuery.data ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Custom Domains</CardTitle>
        <CardDescription>
          Map domains (e.g. <code>healthywithdeni.com</code>) to this tenant so
          public visitors can read your published pages. Add a CNAME on your DNS
          provider pointing to your Vercel deployment, then add the domain
          here.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <form onSubmit={handleAdd} className="grid gap-4 md:grid-cols-[1fr_auto_auto] md:items-end">
          <div className="space-y-2">
            <Label htmlFor="new-domain">Domain</Label>
            <Input
              id="new-domain"
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              placeholder="healthywithdeni.com"
              autoComplete="off"
              spellCheck={false}
            />
          </div>
          <div className="flex items-center gap-2">
            <Switch
              id="is-primary"
              checked={isPrimary}
              onCheckedChange={setIsPrimary}
            />
            <Label htmlFor="is-primary" className="cursor-pointer">
              Primary
            </Label>
          </div>
          <Button type="submit" disabled={createDomain.isPending}>
            {createDomain.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Plus className="mr-2 h-4 w-4" />
            )}
            Add domain
          </Button>
        </form>

        <div className="space-y-3">
          {domainsQuery.isLoading ? (
            Array.from({ length: 2 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full rounded-lg" />
            ))
          ) : errorMessage ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
              {errorMessage}
            </div>
          ) : domains.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-10 text-center">
              <Globe className="mb-2 h-8 w-8 text-muted-foreground" />
              <p className="text-sm font-medium">No domains connected yet</p>
              <p className="text-xs text-muted-foreground">
                Add one above to start serving published pages on your own
                domain.
              </p>
            </div>
          ) : (
            domains.map((domain) => (
              <div
                key={domain.id}
                className="flex items-center justify-between rounded-lg border p-4"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-secondary">
                    <Globe className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-medium">{domain.domain}</p>
                      {domain.isPrimary && (
                        <Badge variant="secondary" className="text-xs">
                          Primary
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Added {formatDate(domain.createdAt)}
                    </p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-destructive"
                  onClick={() => setPendingDelete(domain)}
                  aria-label={`Remove ${domain.domain}`}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))
          )}
        </div>
      </CardContent>

      <AlertDialog
        open={!!pendingDelete}
        onOpenChange={(open) => !open && setPendingDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this domain?</AlertDialogTitle>
            <AlertDialogDescription>
              Public visitors using <strong>{pendingDelete?.domain}</strong>{" "}
              will stop reaching this site once the cache expires.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteDomain.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDeleteConfirmed();
              }}
              disabled={deleteDomain.isPending}
            >
              {deleteDomain.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Removing...
                </>
              ) : (
                "Remove"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
};
