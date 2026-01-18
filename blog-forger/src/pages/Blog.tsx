import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Plus, Search, MoreHorizontal, Edit, Trash2, Eye } from "lucide-react";

const blogPosts = [
  {
    id: 1,
    title: "Getting Started with React 18",
    author: "John Doe",
    status: "published",
    date: "2024-01-15",
    views: 1234,
  },
  {
    id: 2,
    title: "UI Design Trends for 2024",
    author: "Jane Smith",
    status: "draft",
    date: "2024-01-14",
    views: 0,
  },
  {
    id: 3,
    title: "Building Scalable APIs",
    author: "Mike Johnson",
    status: "published",
    date: "2024-01-13",
    views: 856,
  },
  {
    id: 4,
    title: "CSS Grid Mastery",
    author: "Sarah Wilson",
    status: "scheduled",
    date: "2024-01-20",
    views: 0,
  },
  {
    id: 5,
    title: "TypeScript Best Practices",
    author: "Alex Brown",
    status: "published",
    date: "2024-01-12",
    views: 2341,
  },
];

const getStatusBadge = (status: string) => {
  switch (status) {
    case "published":
      return <Badge className="bg-chart-2/20 text-chart-2 hover:bg-chart-2/30">Published</Badge>;
    case "draft":
      return <Badge variant="secondary">Draft</Badge>;
    case "scheduled":
      return <Badge className="bg-chart-1/20 text-chart-1 hover:bg-chart-1/30">Scheduled</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
};

const Blog = () => {
  return (
    <AdminLayout title="Blog Posts" subtitle="Create and manage your blog content">
      <div className="space-y-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle>All Posts</CardTitle>
            <div className="flex items-center gap-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input placeholder="Search posts..." className="w-64 pl-9" />
              </div>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                New Post
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Author</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Views</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {blogPosts.map((post) => (
                  <TableRow key={post.id}>
                    <TableCell className="font-medium">{post.title}</TableCell>
                    <TableCell className="text-muted-foreground">{post.author}</TableCell>
                    <TableCell>{getStatusBadge(post.status)}</TableCell>
                    <TableCell className="text-muted-foreground">{post.date}</TableCell>
                    <TableCell className="text-right">{post.views.toLocaleString()}</TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem>
                            <Eye className="mr-2 h-4 w-4" />
                            View
                          </DropdownMenuItem>
                          <DropdownMenuItem>
                            <Edit className="mr-2 h-4 w-4" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem className="text-destructive">
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
};

export default Blog;
