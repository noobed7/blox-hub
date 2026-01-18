import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { Search, Eye, Mail, Archive, Trash2 } from "lucide-react";
import { useState } from "react";
import { useFeedbackStore, FeedbackMessage } from "@/lib/feedbackStore";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";

const getStatusBadge = (status: string) => {
  switch (status) {
    case "new":
      return <Badge className="bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300">New</Badge>;
    case "read":
      return <Badge variant="secondary">Read</Badge>;
    case "replied":
      return <Badge className="bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300">Replied</Badge>;
    case "archived":
      return <Badge variant="outline">Archived</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
};

const Feedback = () => {
  const { messages, markAsRead, replyToMessage, archiveMessage, deleteMessage } = useFeedbackStore();
  const [selectedFeedback, setSelectedFeedback] = useState<FeedbackMessage | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | FeedbackMessage['status']>('all');
  const [searchQuery, setSearchQuery] = useState("");
  const [replyText, setReplyText] = useState("");
  const [showReplyDialog, setShowReplyDialog] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [messageToDelete, setMessageToDelete] = useState<FeedbackMessage | null>(null);

  const filteredMessages = messages.filter(msg => {
    const matchesStatus = statusFilter === 'all' || msg.status === statusFilter;
    const matchesSearch = msg.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          msg.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          msg.subject.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const newCount = messages.filter(m => m.status === 'new').length;
  const repliedCount = messages.filter(m => m.status === 'replied').length;

  const handleView = (message: FeedbackMessage) => {
    setSelectedFeedback(message);
    if (message.status === 'new') {
      markAsRead(message.id);
    }
  };

  const handleReply = (message: FeedbackMessage) => {
    setSelectedFeedback(message);
    setReplyText(message.reply || '');
    setShowReplyDialog(true);
  };

  const handleSendReply = () => {
    if (selectedFeedback && replyText.trim()) {
      replyToMessage(selectedFeedback.id, replyText);
      toast.success("Reply sent successfully!");
      setShowReplyDialog(false);
      setReplyText("");
    }
  };

  const handleArchive = (id: string) => {
    archiveMessage(id);
    toast.success("Message archived");
  };

  const handleDeleteClick = (message: FeedbackMessage) => {
    setMessageToDelete(message);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = () => {
    if (messageToDelete) {
      deleteMessage(messageToDelete.id);
      toast.success("Message deleted");
      setDeleteDialogOpen(false);
      setMessageToDelete(null);
    }
  };

  return (
    <AdminLayout title="Feedback" subtitle="View and manage contact form submissions">
      <div className="space-y-6">
        <div className="flex gap-2">
          <Badge 
            variant={statusFilter === 'all' ? 'default' : 'outline'} 
            className="cursor-pointer"
            onClick={() => setStatusFilter('all')}
          >
            All ({messages.length})
          </Badge>
          <Badge 
            variant={statusFilter === 'new' ? 'default' : 'outline'} 
            className="cursor-pointer"
            onClick={() => setStatusFilter('new')}
          >
            New ({newCount})
          </Badge>
          <Badge 
            variant={statusFilter === 'replied' ? 'default' : 'outline'} 
            className="cursor-pointer"
            onClick={() => setStatusFilter('replied')}
          >
            Replied ({repliedCount})
          </Badge>
          <Badge 
            variant={statusFilter === 'archived' ? 'default' : 'outline'} 
            className="cursor-pointer"
            onClick={() => setStatusFilter('archived')}
          >
            Archived
          </Badge>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle>
              {statusFilter === 'all' ? 'All Feedback' : `${statusFilter.charAt(0).toUpperCase() + statusFilter.slice(1)} Messages`}
            </CardTitle>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input 
                placeholder="Search feedback..." 
                className="w-64 pl-9"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </CardHeader>
          <CardContent>
            {filteredMessages.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No messages found.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>From</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="w-32">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredMessages.map((item) => (
                    <TableRow key={item.id} className={item.status === "new" ? "bg-accent/30" : ""}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{item.name}</p>
                          <p className="text-sm text-muted-foreground">{item.email}</p>
                        </div>
                      </TableCell>
                      <TableCell className="font-medium">{item.subject}</TableCell>
                      <TableCell>{getStatusBadge(item.status)}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {formatDistanceToNow(new Date(item.date), { addSuffix: true })}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Dialog>
                            <DialogTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => handleView(item)}
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                            </DialogTrigger>
                            <DialogContent className="max-w-lg">
                              <DialogHeader>
                                <DialogTitle>{item.subject}</DialogTitle>
                                <DialogDescription>
                                  From: {item.name} ({item.email})
                                </DialogDescription>
                              </DialogHeader>
                              <div className="py-4 space-y-4">
                                <p className="text-sm text-muted-foreground">
                                  {formatDistanceToNow(new Date(item.date), { addSuffix: true })}
                                </p>
                                <div className="rounded-lg bg-muted p-4">
                                  <p className="text-sm leading-relaxed">{item.message}</p>
                                </div>
                                {item.reply && (
                                  <div className="rounded-lg bg-primary/10 p-4 border-l-4 border-primary">
                                    <p className="text-sm font-medium mb-2">Your Reply:</p>
                                    <p className="text-sm leading-relaxed">{item.reply}</p>
                                    <p className="text-xs text-muted-foreground mt-2">
                                      {item.replyDate && formatDistanceToNow(new Date(item.replyDate), { addSuffix: true })}
                                    </p>
                                  </div>
                                )}
                              </div>
                              <div className="flex gap-2">
                                <Button onClick={() => handleReply(item)}>
                                  <Mail className="mr-2 h-4 w-4" />
                                  {item.reply ? 'Edit Reply' : 'Reply'}
                                </Button>
                                <Button variant="outline" onClick={() => handleArchive(item.id)}>
                                  <Archive className="mr-2 h-4 w-4" />
                                  Archive
                                </Button>
                              </div>
                            </DialogContent>
                          </Dialog>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8"
                            onClick={() => handleReply(item)}
                          >
                            <Mail className="h-4 w-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8"
                            onClick={() => handleArchive(item.id)}
                          >
                            <Archive className="h-4 w-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8 text-destructive"
                            onClick={() => handleDeleteClick(item)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={showReplyDialog} onOpenChange={setShowReplyDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reply to {selectedFeedback?.name}</DialogTitle>
            <DialogDescription>
              Subject: {selectedFeedback?.subject}
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div className="rounded-lg bg-muted p-3">
              <p className="text-sm italic">"{selectedFeedback?.message}"</p>
            </div>
            <Textarea
              placeholder="Write your reply..."
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              rows={6}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowReplyDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleSendReply}>
              <Mail className="mr-2 h-4 w-4" />
              Send Reply
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Message?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete the message from <strong>{messageToDelete?.name}</strong>? 
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {messageToDelete && (
            <div className="space-y-2 my-2">
              <div className="rounded-lg bg-muted p-3">
                <p className="text-sm font-medium mb-1">Subject: {messageToDelete.subject}</p>
                <p className="text-sm text-muted-foreground italic line-clamp-2">"{messageToDelete.message}"</p>
              </div>
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleDeleteConfirm}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete Message
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
};

export default Feedback;
