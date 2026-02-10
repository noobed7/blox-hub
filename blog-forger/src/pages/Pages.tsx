import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, FileText, MapPin, Calendar, Settings } from "lucide-react";

const pageTypes = [
  {
    id: "contacts",
    icon: MapPin,
    title: "Contact Page",
    description: "Offices, stores, and contact information with Google Maps integration",
    fields: ["Company Name", "Address", "Phone", "Email", "Map Coordinates", "Business Hours"],
    status: "configured",
  },
  {
    id: "events",
    icon: Calendar,
    title: "Events Page",
    description: "Upcoming events with search and list functionality",
    fields: ["Event Title", "Date & Time", "Location", "Description", "Registration Link", "Capacity"],
    status: "configured",
  },
  {
    id: "blogs",
    icon: FileText,
    title: "Blog Index",
    description: "Main blog listing page with categories and filters",
    fields: ["Posts Per Page", "Featured Posts", "Category Filters", "Archive Layout"],
    status: "pending",
  },
  {
    id: "custom",
    icon: Settings,
    title: "Custom Page",
    description: "Build a custom page with drag-and-drop components",
    fields: ["Page Title", "URL Slug", "Template", "Components"],
    status: "pending",
  },
];

const existingPages = [
  { id: 1, title: "Home", type: "landing", status: "published", lastModified: "2024-01-15" },
  { id: 2, title: "About Us", type: "custom", status: "published", lastModified: "2024-01-14" },
  { id: 3, title: "Contact", type: "contacts", status: "published", lastModified: "2024-01-13" },
  { id: 4, title: "Events", type: "events", status: "draft", lastModified: "2024-01-12" },
  { id: 5, title: "Blog", type: "blogs", status: "published", lastModified: "2024-01-10" },
];

const Pages = () => {
  return (
    <AdminLayout title="Pages" subtitle="Create and manage your site pages">
      <div className="space-y-6">
        <Tabs defaultValue="types" className="space-y-6">
          <TabsList>
            <TabsTrigger value="types">Page Types</TabsTrigger>
            <TabsTrigger value="existing">Existing Pages</TabsTrigger>
          </TabsList>

          <TabsContent value="types" className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              {pageTypes.map((type) => {
                const Icon = type.icon;
                return (
                  <Card key={type.id} className="relative overflow-hidden">
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                            <Icon className="h-5 w-5 text-primary" />
                          </div>
                          <div>
                            <CardTitle className="text-lg">{type.title}</CardTitle>
                            <CardDescription>{type.description}</CardDescription>
                          </div>
                        </div>
                        <Badge variant={type.status === "configured" ? "default" : "secondary"}>
                          {type.status}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="mb-4">
                        <p className="text-sm font-medium text-muted-foreground mb-2">Available Fields:</p>
                        <div className="flex flex-wrap gap-2">
                          {type.fields.map((field) => (
                            <Badge key={field} variant="outline" className="text-xs">
                              {field}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <Button className="w-full">
                        <Plus className="mr-2 h-4 w-4" />
                        Create {type.title}
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="existing">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>All Pages</CardTitle>
                <Button>
                  <Plus className="mr-2 h-4 w-4" />
                  New Page
                </Button>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {existingPages.map((page) => (
                    <div
                      key={page.id}
                      className="flex items-center justify-between rounded-lg border p-4 transition-colors hover:bg-accent/50"
                    >
                      <div className="flex items-center gap-4">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary">
                          <FileText className="h-5 w-5 text-secondary-foreground" />
                        </div>
                        <div>
                          <p className="font-medium">{page.title}</p>
                          <p className="text-sm text-muted-foreground">
                            {page.type} • Last modified: {page.lastModified}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge variant={page.status === "published" ? "default" : "secondary"}>
                          {page.status}
                        </Badge>
                        <Button variant="outline" size="sm">
                          Edit
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AdminLayout>
  );
};

export default Pages;
