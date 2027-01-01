import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { Search, Eye, Mail, MailOpen, Trash2, Download, Loader2 } from "lucide-react";
import {
  useContactMessages,
  useDeleteContactMessage,
  useDeleteSubscriber,
  useSetMessageRead,
  useSubscribers,
} from "@/hooks/useFeedback";
import { ApiError, subscribersApi, type ContactMessageRecord, type SubscriberRecord } from "@/lib/api";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";

const PAGE_SIZE = 25;

const errorMessage = (err: unknown, fallback: string) =>
  err instanceof ApiError ? err.message : fallback;

const Pager = ({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) =>
  totalPages > 1 ? (
    <div className="flex items-center justify-between gap-2 pt-4 sm:justify-end">
      <Button variant="outline" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Previous
      </Button>
      <span className="text-sm text-muted-foreground">
        Page {page} of {totalPages}
      </span>
      <Button variant="outline" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
        Next
      </Button>
    </div>
  ) : null;

const MessagesTab = () => {
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [selected, setSelected] = useState<ContactMessageRecord | null>(null);
  const [toDelete, setToDelete] = useState<ContactMessageRecord | null>(null);

  const query = useContactMessages({ page, limit: PAGE_SIZE, unread: unreadOnly });
  const setRead = useSetMessageRead();
  const remove = useDeleteContactMessage();

  const messages = query.data?.messages ?? [];

  const openMessage = (m: ContactMessageRecord) => {
    setSelected(m);
    if (!m.isRead) {
      setRead.mutate({ id: m.id, isRead: true });
    }
  };

  const toggleRead = (m: ContactMessageRecord) =>
    setRead.mutate(
      { id: m.id, isRead: !m.isRead },
      { onError: (err) => toast.error(errorMessage(err, "Failed to update message")) }
    );

  const confirmDelete = () => {
    if (!toDelete) return;
    remove.mutate(toDelete.id, {
      onSuccess: () => {
        toast.success("Message deleted");
        setToDelete(null);
      },
      onError: (err) => toast.error(errorMessage(err, "Failed to delete message")),
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Button
          size="sm"
          className="rounded-full"
          variant={!unreadOnly ? "default" : "outline"}
          aria-pressed={!unreadOnly}
          onClick={() => { setUnreadOnly(false); setPage(1); }}
        >
          All
        </Button>
        <Button
          size="sm"
          className="rounded-full"
          variant={unreadOnly ? "default" : "outline"}
          aria-pressed={unreadOnly}
          onClick={() => { setUnreadOnly(true); setPage(1); }}
        >
          Unread ({query.data?.unread ?? 0})
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{unreadOnly ? "Unread messages" : "Contact messages"}</CardTitle>
        </CardHeader>
        <CardContent>
          {query.isLoading ? (
            <div className="space-y-2">
              {[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : query.isError ? (
            <p className="text-center text-destructive py-8">
              {errorMessage(query.error, "Failed to load messages.")}
            </p>
          ) : messages.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No messages yet.</p>
          ) : (
            <>
            <div className="space-y-2 md:hidden">
              {messages.map((m) => (
                <div key={m.id} className={`rounded-lg border p-3 ${!m.isRead ? "bg-accent/30" : ""}`}>
                  <button type="button" className="block w-full min-h-[44px] text-left" onClick={() => openMessage(m)}>
                    <div className="flex items-start justify-between gap-2">
                      <p className={`break-words ${!m.isRead ? "font-semibold" : "font-medium"}`}>{m.name}</p>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(m.date), { addSuffix: true })}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground break-words">{m.email}</p>
                    <p className={`mt-1 text-sm break-words ${!m.isRead ? "font-semibold" : ""}`}>
                      {m.subject || <span className="text-muted-foreground italic">(no subject)</span>}
                    </p>
                  </button>
                  <div className="mt-1 flex justify-end gap-1">
                    <Button variant="ghost" size="icon" aria-label={m.isRead ? "Mark as unread" : "Mark as read"} onClick={() => toggleRead(m)}>
                      {m.isRead ? <Mail className="h-4 w-4" /> : <MailOpen className="h-4 w-4" />}
                    </Button>
                    <Button variant="ghost" size="icon" className="text-destructive" aria-label="Delete" onClick={() => setToDelete(m)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>From</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Received</TableHead>
                  <TableHead className="w-32">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {messages.map((m) => (
                  <TableRow key={m.id} className={!m.isRead ? "bg-accent/30" : ""}>
                    <TableCell>
                      <p className={!m.isRead ? "font-semibold" : "font-medium"}>{m.name}</p>
                      <p className="text-sm text-muted-foreground">{m.email}</p>
                    </TableCell>
                    <TableCell className={!m.isRead ? "font-semibold" : ""}>
                      {m.subject || <span className="text-muted-foreground italic">(no subject)</span>}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDistanceToNow(new Date(m.date), { addSuffix: true })}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="View" title="View" onClick={() => openMessage(m)}>
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          title={m.isRead ? "Mark as unread" : "Mark as read"}
                          onClick={() => toggleRead(m)}
                        >
                          {m.isRead ? <Mail className="h-4 w-4" /> : <MailOpen className="h-4 w-4" />}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive"
                          title="Delete"
                          onClick={() => setToDelete(m)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
            </>
          )}
          <Pager page={page} totalPages={query.data?.totalPages ?? 1} onChange={setPage} />
        </CardContent>
      </Card>

      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{selected?.subject || "(no subject)"}</DialogTitle>
            <DialogDescription>
              From: {selected?.name} (<a className="underline" href={`mailto:${selected?.email}`}>{selected?.email}</a>)
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                {new Date(selected.date).toLocaleString()}
              </p>
              <div className="rounded-lg bg-muted p-4">
                <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">{selected.message}</p>
              </div>
              <Button asChild>
                <a href={`mailto:${selected.email}?subject=${encodeURIComponent(`Re: ${selected.subject}`)}`}>
                  <Mail className="mr-2 h-4 w-4" />
                  Reply by email
                </a>
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete message?</AlertDialogTitle>
            <AlertDialogDescription>
              The message from <strong>{toDelete?.name}</strong> will be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => { e.preventDefault(); confirmDelete(); }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {remove.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

const SubscribersTab = () => {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [toDelete, setToDelete] = useState<SubscriberRecord | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(id);
  }, [searchInput]);

  const query = useSubscribers({ page, limit: PAGE_SIZE, search });
  const remove = useDeleteSubscriber();
  const subscribers = query.data?.subscribers ?? [];

  const handleExport = async () => {
    setExporting(true);
    try {
      const blob = await subscribersApi.exportCsv();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "subscribers.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(errorMessage(err, "Export failed"));
    } finally {
      setExporting(false);
    }
  };

  const confirmDelete = () => {
    if (!toDelete) return;
    remove.mutate(toDelete.id, {
      onSuccess: () => {
        toast.success("Subscriber removed");
        setToDelete(null);
      },
      onError: (err) => toast.error(errorMessage(err, "Failed to remove subscriber")),
    });
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 gap-2 flex-wrap">
          <CardTitle>Newsletter subscribers ({query.data?.total ?? 0})</CardTitle>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                inputMode="email"
                enterKeyHint="search"
                placeholder="Search email..."
                className="sm:w-56 pl-9"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>
            <Button variant="outline" onClick={handleExport} disabled={exporting}>
              {exporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
              Export CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {query.isLoading ? (
            <div className="space-y-2">
              {[0, 1, 2].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : query.isError ? (
            <p className="text-center text-destructive py-8">
              {errorMessage(query.error, "Failed to load subscribers.")}
            </p>
          ) : subscribers.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No subscribers yet.</p>
          ) : (
            <>
            <div className="space-y-2 md:hidden">
              {subscribers.map((s) => (
                <div key={s.id} className="flex items-center gap-2 rounded-lg border p-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium break-all">{s.email}</p>
                    <p className="text-xs text-muted-foreground">
                      {s.language ? `${s.language.toUpperCase()} • ` : ""}
                      {formatDistanceToNow(new Date(s.date), { addSuffix: true })}
                    </p>
                  </div>
                  <Button variant="ghost" size="icon" className="shrink-0 text-destructive" aria-label={`Remove ${s.email}`} onClick={() => setToDelete(s)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
            <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Language</TableHead>
                  <TableHead>Source page</TableHead>
                  <TableHead>Subscribed</TableHead>
                  <TableHead className="w-16">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {subscribers.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.email}</TableCell>
                    <TableCell className="uppercase text-muted-foreground">{s.language ?? "-"}</TableCell>
                    <TableCell className="text-muted-foreground">{s.source ?? "-"}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDistanceToNow(new Date(s.date), { addSuffix: true })}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive"
                        title="Remove"
                        onClick={() => setToDelete(s)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
            </>
          )}
          <Pager page={page} totalPages={query.data?.totalPages ?? 1} onChange={setPage} />
        </CardContent>
      </Card>

      <AlertDialog open={!!toDelete} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove subscriber?</AlertDialogTitle>
            <AlertDialogDescription>
              <strong>{toDelete?.email}</strong> will be removed from your subscriber list.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => { e.preventDefault(); confirmDelete(); }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {remove.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

const Feedback = () => (
  <AdminLayout title="Feedback" subtitle="Contact messages and newsletter subscribers from your site">
    <Tabs defaultValue="messages" className="space-y-4">
      <TabsList className="grid w-full grid-cols-2 h-12 [&>button]:h-full sm:inline-flex sm:w-auto sm:h-10">
        <TabsTrigger value="messages">Messages</TabsTrigger>
        <TabsTrigger value="subscribers">Subscribers</TabsTrigger>
      </TabsList>
      <TabsContent value="messages">
        <MessagesTab />
      </TabsContent>
      <TabsContent value="subscribers">
        <SubscribersTab />
      </TabsContent>
    </Tabs>
  </AdminLayout>
);

export default Feedback;
