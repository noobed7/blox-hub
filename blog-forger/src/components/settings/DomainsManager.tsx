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
import {
  Plus,
  Trash2,
  Globe,
  Loader2,
  CheckCircle2,
  Clock,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import {
  useCreateDomain,
  useDeleteDomain,
  useDomainsList,
  useVerifyDomain,
} from "@/hooks/useDomains";
import { ApiError, type DomainRecord } from "@/lib/api";

const formatDate = (value: string) => new Date(value).toLocaleDateString();

export const DomainsManager = () => {
  const domainsQuery = useDomainsList();
  const createDomain = useCreateDomain();
  const deleteDomain = useDeleteDomain();
  const verifyDomain = useVerifyDomain();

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

  const handleVerify = async (domain: DomainRecord) => {
    try {
      const result = await verifyDomain.mutateAsync(domain.id);
      if (result.status === "verified") {
        toast.success(`${domain.domain} is verified and live`);
      } else {
        toast.message(`${domain.domain} is not verified yet`, {
          description: "Add the DNS records below, then check again.",
        });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to verify domain");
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
          Connect a domain (e.g. <code>healthywithdeni.com</code>) to serve your
          published pages publicly. After adding it, point the DNS records shown
          below at Vercel and click Verify — once verified, your site is live on
          that domain.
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
              autoCapitalize="none"
              inputMode="url"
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
            domains.map((domain) => {
              const isVerified = domain.status === "verified";
              const isVerifying =
                verifyDomain.isPending && verifyDomain.variables === domain.id;
              return (
                <div key={domain.id} className="rounded-lg border p-4 space-y-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-secondary">
                        <Globe className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium break-all">{domain.domain}</p>
                          {domain.isPrimary && (
                            <Badge variant="secondary" className="text-xs">
                              Primary
                            </Badge>
                          )}
                          {isVerified ? (
                            <Badge className="gap-1 bg-green-600 text-xs hover:bg-green-600">
                              <CheckCircle2 className="h-3 w-3" />
                              Verified
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="gap-1 text-xs text-amber-600">
                              <Clock className="h-3 w-3" />
                              Pending
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Added {formatDate(domain.createdAt)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleVerify(domain)}
                        disabled={isVerifying}
                      >
                        {isVerifying ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <RefreshCw className="mr-2 h-4 w-4" />
                        )}
                        {isVerified ? "Re-check" : "Verify"}
                      </Button>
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
                  </div>

                  {!isVerified && domain.dnsRecords.length > 0 && (
                    <div className="rounded-md border bg-muted/30 p-3">
                      <p className="mb-2 text-xs font-medium text-muted-foreground">
                        Add these records at your DNS provider, then click Verify:
                      </p>
                      <div className="space-y-2">
                        {domain.dnsRecords.map((record, i) => (
                          <div
                            key={i}
                            className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs sm:grid-cols-[60px_1fr_2fr]"
                          >
                            <span className="font-mono font-semibold">{record.type}</span>
                            <span className="font-mono break-all text-muted-foreground">
                              {record.name}
                            </span>
                            <span className="font-mono break-all">{record.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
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
