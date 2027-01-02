import { BlogComponent, Template } from "./types";
import { cloneBlocks } from "./tree";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useDeleteTemplate, useTemplates } from "@/hooks/useTemplates";
import type { SavedTemplate } from "@/lib/api/types";
import { toast } from "sonner";

// Neutral starting points. Names, links, images and posts come from the tenant's
// own data, so nothing here belongs to a particular blog.
const starter = (id: string, name: string, description: string, blocks: [BlogComponent["type"], Record<string, unknown>][]): Template => ({
  id,
  name,
  description,
  thumbnail: "",
  components: blocks.map(([type, props], order) => ({ id: `${id}-${order}`, type, props, order })),
});

const header: [BlogComponent["type"], Record<string, unknown>] = ["header", { title: "My Blog", showSearch: true, navItems: [] }];
const footer: [BlogComponent["type"], Record<string, unknown>] = ["footer", { copyrightText: "", showSocialLinks: false, showNavigation: false }];

const templates: Template[] = [
  { id: "blank", name: "Blank Canvas", description: "Start from scratch", thumbnail: "", components: [] },
  starter("home", "Home", "Header, hero with search, latest posts and newsletter sign-up", [
    header,
    ["hero", { showSearch: true }],
    ["recipe-grid", { styles: { root: { base: { perRow: 2 } } }, showCategory: true, showExcerpt: true, recipes: [], binding: { mode: "query", query: { limit: 10, paginate: true } } }],
    ["pagination", { variant: "numbers", binding: { mode: "query", query: {} } }],
    ["newsletter", {}],
    footer,
  ]),
  starter("about", "About", "Title, photo and text", [
    header,
    ["page-header", { title: "About", description: "", align: "center" }],
    ["image-block", { src: "", alt: "", size: "large", alignment: "center" }],
    ["text-block", { content: "<p>Tell your readers who you are.</p>" }],
    footer,
  ]),
  starter("contact", "Contact", "Title and contact form", [
    header,
    ["page-header", { title: "Contact", description: "", align: "center" }],
    ["contact-form", { showSubject: true }],
    footer,
  ]),
];

interface TemplateSelectorProps {
  onSelect: (components: BlogComponent[], templateId?: string) => void;
  onClose: () => void;
}

export const TemplateSelector = ({ onSelect, onClose }: TemplateSelectorProps) => {
  const templatesQuery = useTemplates();
  const savedTemplates = templatesQuery.data ?? [];
  const deleteTemplate = useDeleteTemplate();

  const use = (components: BlogComponent[], templateId?: string) => {
    const stamp = Date.now();
    let n = 0;
    onSelect(cloneBlocks(components, (type) => `${type}-${stamp}-${n++}`), templateId);
    onClose();
  };
  const handleSelect = (template: Template) => use(template.components);
  const handleSelectSaved = (template: SavedTemplate) => use(template.components, template.id);

  const handleDelete = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (confirm("Are you sure you want to delete this template?")) {
      deleteTemplate.mutate(id, {
        onSuccess: () => toast.success("Template deleted"),
        onError: (err) => toast.error(err.message),
      });
    }
  };

  return (
    <Tabs defaultValue="starter" className="w-full flex flex-col overflow-hidden min-h-0">
      <TabsList className="grid w-full grid-cols-2 shrink-0">
        <TabsTrigger value="starter">Starter Templates</TabsTrigger>
        <TabsTrigger value="saved">
          My Templates {savedTemplates.length > 0 && `(${savedTemplates.length})`}
        </TabsTrigger>
      </TabsList>

      <TabsContent value="starter" className="mt-4 overflow-y-auto pr-1 max-h-[60vh]">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((template) => (
            <Card
              key={template.id}
              className={cn(
                "cursor-pointer hover:border-primary transition-colors",
                template.id === "blank" && "border-dashed"
              )}
              onClick={() => handleSelect(template)}
            >
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">{template.name}</CardTitle>
                <CardDescription className="line-clamp-2">{template.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-32 bg-muted rounded-lg flex items-center justify-center">
                  {template.id === "blank" ? (
                    <span className="text-muted-foreground text-sm">Empty</span>
                  ) : (
                    <div className="w-full h-full p-2 space-y-1">
                      {template.components.slice(0, 4).map((c, i) => (
                        <div
                          key={i}
                          className="h-5 bg-muted-foreground/20 rounded"
                          style={{ width: `${60 + ((i * 13) % 40)}%` }}
                        />
                      ))}
                    </div>
                  )}
                </div>
                {template.id !== "blank" && (
                  <div className="mt-3">
                    <Badge variant="secondary" className="text-xs">
                      {template.components.length} components
                    </Badge>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </TabsContent>

      <TabsContent value="saved" className="mt-4 overflow-y-auto pr-1 max-h-[60vh]">
        {templatesQuery.isError ? (
          <p className="py-12 text-center text-sm text-destructive">Could not load your templates.</p>
        ) : savedTemplates.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">No saved templates yet</p>
            <p className="text-sm text-muted-foreground mt-2">
              Build a page, then choose "More" and "Save as template"
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {savedTemplates.map((template) => (
              <Card
                key={template.id}
                className="cursor-pointer hover:border-primary transition-colors group relative"
                onClick={() => handleSelectSaved(template)}
              >
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute top-2 right-2 z-10 h-11 w-11 lg:h-8 lg:w-8 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100 transition-opacity text-destructive hover:text-destructive"
                  onClick={(e) => handleDelete(e, template.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg pr-8">{template.name}</CardTitle>
                  <CardDescription className="line-clamp-2">
                    {template.description || "No description"}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-32 bg-muted rounded-lg p-2">
                    <div className="w-full h-full space-y-1">
                      {template.components.slice(0, 4).map((c, i) => (
                        <div
                          key={i}
                          className="h-5 bg-muted-foreground/20 rounded"
                          style={{ width: `${60 + ((i * 13) % 40)}%` }}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-between mt-3">
                    <Badge variant="secondary" className="text-xs">
                      {template.components.length} components
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {new Date(template.updatedAt).toLocaleDateString()}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </TabsContent>
    </Tabs>
  );
};
