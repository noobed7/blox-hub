import { useState, useCallback, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  CollisionDetection,
  pointerWithin,
  rectIntersection,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { ComponentPalette, getComponentMeta } from "@/components/blog-builder/ComponentPalette";
import { BuilderCanvas } from "@/components/blog-builder/BuilderCanvas";
import { PropertyPanel } from "@/components/blog-builder/PropertyPanel";
import { TemplateSelector } from "@/components/blog-builder/TemplateSelector";
import { ThemeSelector, themes } from "@/components/blog-builder/ThemeSelector";
import { ComponentPreview } from "@/components/blog-builder/ComponentPreview";
import { BlogComponent, ComponentType, Theme } from "@/components/blog-builder/types";
import { makeDefaultProps } from "@/components/blog-builder/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Search,
  Eye,
  Save,
  Upload,
  LayoutTemplate,
  X,
  Monitor,
  ChevronDown,
  Settings as SettingsIcon,
  Loader2,
  FileText,
  GripVertical,
} from "lucide-react";
import { toast } from "sonner";
import { templateStore } from "@/lib/templateStore";
import { ApiError } from "@/lib/api";
import {
  useCreatePage,
  usePage,
  useUpdatePage,
} from "@/hooks/usePages";

type PageMeta = {
  title: string;
  description: string;
  category: string;
};

const EMPTY_META: PageMeta = { title: "", description: "", category: "" };

const BlogBuilder = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const pageIdFromUrl = searchParams.get("id");

  const [components, setComponents] = useState<BlogComponent[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeDrag, setActiveDrag] = useState<{
    label: string;
    icon: React.ReactNode;
  } | null>(null);
  const [selectedTheme, setSelectedTheme] = useState("default");
  const [showPreview, setShowPreview] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [showSettingsDialog, setShowSettingsDialog] = useState(false);
  const [currentPageId, setCurrentPageId] = useState<string | null>(pageIdFromUrl);
  const [currentTemplateId, setCurrentTemplateId] = useState<string | null>(null);
  const [pageMeta, setPageMeta] = useState<PageMeta>(EMPTY_META);
  const [saveForm, setSaveForm] = useState({ name: "", description: "" });
  const [pendingPublishAfterMeta, setPendingPublishAfterMeta] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    })
  );

  const pageQuery = usePage(currentPageId);
  const createPage = useCreatePage();
  const updatePage = useUpdatePage();

  // Hydrate from server when an id is present (or changes).
  useEffect(() => {
    if (currentPageId !== pageIdFromUrl) {
      setCurrentPageId(pageIdFromUrl);
    }
  }, [pageIdFromUrl, currentPageId]);

  useEffect(() => {
    if (!pageQuery.data) return;
    setComponents(pageQuery.data.content ?? []);
    setPageMeta({
      title: pageQuery.data.title ?? "",
      description: pageQuery.data.description ?? "",
      category: pageQuery.data.category ?? "",
    });
    setSelectedTheme(pageQuery.data.theme || "default");
    setShowTemplates(false);
  }, [pageQuery.data]);

  // If we land on /blog-builder with no id, show the templates picker (the
  // previous default behavior) only on initial mount.
  useEffect(() => {
    if (!pageIdFromUrl) setShowTemplates(true);
  }, [pageIdFromUrl]);

  const findComponent = (id: string | null): BlogComponent | null => {
    if (!id) return null;
    const mainComponent = components.find((c) => c.id === id);
    if (mainComponent) return mainComponent;
    for (const component of components) {
      if (component.type === "two-column-layout") {
        const leftContent = (component.props.leftContent as BlogComponent[]) || [];
        const rightContent = (component.props.rightContent as BlogComponent[]) || [];
        const found = [...leftContent, ...rightContent].find((c) => c.id === id);
        if (found) return found;
      }
    }
    return null;
  };

  const selectedComponent = findComponent(selectedId);

  // Prefer a specific drop target (an item or a column zone) over the generic
  // "canvas" container, so a new component lands where the pointer is instead
  // of always falling back to the end of the list.
  const collisionDetection: CollisionDetection = useCallback((args) => {
    const pointerCollisions = pointerWithin(args);
    const collisions = pointerCollisions.length
      ? pointerCollisions
      : rectIntersection(args);
    const specific = collisions.filter((c) => c.id !== "canvas");
    return specific.length ? specific : collisions;
  }, []);

  const makeComponent = (type: ComponentType): BlogComponent => ({
    id: `${type}-${Date.now()}`,
    type,
    props: makeDefaultProps(type),
    order: 0,
  });

  const reindex = (list: BlogComponent[]) =>
    list.map((c, i) => ({ ...c, order: i }));

  // Locate an id inside a two-column layout's zones.
  const findNested = (
    id: string
  ): { parentId: string; zone: "leftContent" | "rightContent"; index: number } | null => {
    for (const c of components) {
      if (c.type !== "two-column-layout") continue;
      const left = (c.props.leftContent as BlogComponent[]) || [];
      const li = left.findIndex((n) => n.id === id);
      if (li !== -1) return { parentId: c.id, zone: "leftContent", index: li };
      const right = (c.props.rightContent as BlogComponent[]) || [];
      const ri = right.findIndex((n) => n.id === id);
      if (ri !== -1) return { parentId: c.id, zone: "rightContent", index: ri };
    }
    return null;
  };

  const insertIntoZone = (
    parentId: string,
    zone: "leftContent" | "rightContent",
    component: BlogComponent,
    index: number
  ) => {
    setComponents((prev) =>
      prev.map((c) => {
        if (c.id === parentId && c.type === "two-column-layout") {
          const content = [...((c.props[zone] as BlogComponent[]) || [])];
          const at = Math.min(Math.max(index, 0), content.length);
          content.splice(at, 0, component);
          return { ...c, props: { ...c.props, [zone]: content } };
        }
        return c;
      })
    );
  };

  const handleDragStart = (event: DragStartEvent) => {
    const data = event.active.data.current;
    if (data?.isNew) {
      const meta = getComponentMeta(data.type as ComponentType);
      setActiveDrag({
        label: meta?.label ?? "Component",
        icon: meta?.icon ?? <GripVertical className="h-4 w-4" />,
      });
      return;
    }
    const component = findComponent(String(event.active.id));
    const meta = component ? getComponentMeta(component.type) : undefined;
    setActiveDrag({
      label: meta?.label ?? "Component",
      icon: meta?.icon ?? <GripVertical className="h-4 w-4" />,
    });
  };

  const handleDragCancel = () => setActiveDrag(null);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveDrag(null);
    if (!over) return;

    const activeData = active.data.current;
    const overId = String(over.id);

    // Insert after the hovered item when the drop point is past its vertical
    // midpoint; otherwise before it.
    const dropIsAfter = (() => {
      const activeRect = active.rect.current.translated;
      const overRect = over.rect;
      if (!activeRect || !overRect) return false;
      const activeCenter = activeRect.top + activeRect.height / 2;
      const overCenter = overRect.top + overRect.height / 2;
      return activeCenter > overCenter;
    })();

    if (activeData?.isNew) {
      const newComponent = makeComponent(activeData.type as ComponentType);

      // Dropped on an empty column zone.
      if (overId.endsWith("-left") || overId.endsWith("-right")) {
        const parentId = overId.replace(/-(left|right)$/, "");
        const zone = overId.endsWith("-left") ? "leftContent" : "rightContent";
        insertIntoZone(parentId, zone, newComponent, Number.MAX_SAFE_INTEGER);
        setSelectedId(newComponent.id);
        return;
      }

      // Dropped over a component that lives inside a column zone.
      const nested = findNested(overId);
      if (nested) {
        insertIntoZone(
          nested.parentId,
          nested.zone,
          newComponent,
          nested.index + (dropIsAfter ? 1 : 0)
        );
        setSelectedId(newComponent.id);
        return;
      }

      // Dropped over a top-level component → insert at that position.
      const topIndex = components.findIndex((c) => c.id === overId);
      if (topIndex !== -1) {
        setComponents((prev) => {
          const next = [...prev];
          next.splice(topIndex + (dropIsAfter ? 1 : 0), 0, newComponent);
          return reindex(next);
        });
        setSelectedId(newComponent.id);
        return;
      }

      // Fallback (empty canvas / gaps) → append to the end.
      setComponents((prev) => reindex([...prev, newComponent]));
      setSelectedId(newComponent.id);
      return;
    }

    // Reordering existing top-level components.
    if (active.id !== over.id) {
      setComponents((items) => {
        const oldIndex = items.findIndex((i) => i.id === active.id);
        if (oldIndex === -1) return items;
        let newIndex = items.findIndex((i) => i.id === over.id);
        if (newIndex === -1) newIndex = items.length - 1;
        return reindex(arrayMove(items, oldIndex, newIndex));
      });
    }
  };

  const handleUpdateComponent = useCallback(
    (id: string, props: Record<string, unknown>) => {
      setComponents((prev) =>
        prev.map((c) => {
          if (c.id === id) return { ...c, props };
          if (c.type === "two-column-layout") {
            const leftContent = (c.props.leftContent as BlogComponent[]) || [];
            const rightContent = (c.props.rightContent as BlogComponent[]) || [];
            const updatedLeft = leftContent.map((item) =>
              item.id === id ? { ...item, props } : item
            );
            const updatedRight = rightContent.map((item) =>
              item.id === id ? { ...item, props } : item
            );
            if (
              JSON.stringify(leftContent) !== JSON.stringify(updatedLeft) ||
              JSON.stringify(rightContent) !== JSON.stringify(updatedRight)
            ) {
              return {
                ...c,
                props: {
                  ...c.props,
                  leftContent: updatedLeft,
                  rightContent: updatedRight,
                },
              };
            }
          }
          return c;
        })
      );
    },
    []
  );

  const handleDeleteComponent = useCallback(
    (id: string) => {
      const mainComponent = components.find((c) => c.id === id);
      if (mainComponent) {
        setComponents((prev) => prev.filter((c) => c.id !== id));
        if (selectedId === id) setSelectedId(null);
        return;
      }
      setComponents((prev) =>
        prev.map((c) => {
          if (c.type === "two-column-layout") {
            const leftContent = (c.props.leftContent as BlogComponent[]) || [];
            const rightContent = (c.props.rightContent as BlogComponent[]) || [];
            return {
              ...c,
              props: {
                ...c.props,
                leftContent: leftContent.filter((item) => item.id !== id),
                rightContent: rightContent.filter((item) => item.id !== id),
              },
            };
          }
          return c;
        })
      );
      if (selectedId === id) setSelectedId(null);
    },
    [selectedId, components]
  );

  useEffect(() => {
    const handleNestedSelect = (e: Event) => {
      const customEvent = e as CustomEvent;
      setSelectedId(customEvent.detail.id);
    };
    const handleNestedDelete = (e: Event) => {
      const customEvent = e as CustomEvent;
      handleDeleteComponent(customEvent.detail.id);
    };

    window.addEventListener("component-select", handleNestedSelect);
    window.addEventListener("component-delete", handleNestedDelete);
    return () => {
      window.removeEventListener("component-select", handleNestedSelect);
      window.removeEventListener("component-delete", handleNestedDelete);
    };
  }, [handleDeleteComponent]);

  useEffect(() => {
    if (showPreview) {
      const previewElement = document.getElementById("full-screen-preview");
      const currentTheme = themes.find((t) => t.id === selectedTheme);
      if (previewElement && currentTheme) {
        setTimeout(() => applyThemeToElement(previewElement, currentTheme), 0);
      }
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") setShowPreview(false);
      };
      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }
  }, [showPreview, selectedTheme]);

  // Re-apply the selected theme to the canvas on load and whenever the theme or
  // the rendered components change (the canvas node is remounted with content).
  useEffect(() => {
    const canvasElement = document.getElementById("blog-builder-canvas");
    const currentTheme = themes.find((t) => t.id === selectedTheme);
    if (canvasElement && currentTheme) {
      setTimeout(() => applyThemeToElement(canvasElement, currentTheme), 0);
    }
  }, [selectedTheme, components]);

  const handleSelectTemplate = (templateComponents: BlogComponent[], templateId?: string) => {
    setComponents(templateComponents);
    setCurrentTemplateId(templateId || null);
    setShowTemplates(false);
  };

  const applyThemeToElement = (element: HTMLElement, theme: Theme) => {
    element.style.setProperty("--primary", theme.colors.primary);
    element.style.setProperty("--secondary", theme.colors.secondary);
    element.style.setProperty("--background", theme.colors.background);
    element.style.setProperty("--foreground", theme.colors.text);
    element.style.setProperty("--accent", theme.colors.accent);
    element.style.setProperty(
      "--font-heading",
      theme.fonts.heading === "serif" ? "Lora, serif" : "Inter, sans-serif"
    );
    element.style.setProperty(
      "--font-body",
      theme.fonts.body === "serif" ? "Lora, serif" : "Inter, sans-serif"
    );
  };

  const handleThemeChange = (theme: Theme) => {
    setSelectedTheme(theme.id);
    const canvasElement = document.getElementById("blog-builder-canvas");
    if (canvasElement) applyThemeToElement(canvasElement, theme);
    const previewElement = document.getElementById("full-screen-preview");
    if (previewElement) applyThemeToElement(previewElement, theme);
    toast.success(`Theme "${theme.name}" applied`);
  };

  // ----- Save / Publish to backend -------------------------------------------------

  const persistPage = async (status: "draft" | "published") => {
    if (components.length === 0) {
      toast.error("Add some components before saving");
      return;
    }
    if (!pageMeta.title.trim()) {
      // Defer until the user fills the meta dialog. If publishing, mark intent.
      setPendingPublishAfterMeta(status === "published");
      setShowSettingsDialog(true);
      return;
    }

    const payload = {
      title: pageMeta.title.trim(),
      description: pageMeta.description.trim() || undefined,
      category: pageMeta.category.trim() || undefined,
      content: components,
      theme: selectedTheme,
      status,
    };

    try {
      if (currentPageId) {
        const result = await updatePage.mutateAsync({
          id: currentPageId,
          input: payload,
        });
        toast.success(
          status === "published" ? "Page published" : "Draft saved"
        );
        // Keep editing the draft id (stable across saves)
        setCurrentPageId(result.draft.id);
        setSearchParams({ id: result.draft.id }, { replace: true });
      } else {
        const result = await createPage.mutateAsync(payload);
        toast.success(
          status === "published" ? "Page created and published" : "Draft created"
        );
        setCurrentPageId(result.draft.id);
        setSearchParams({ id: result.draft.id }, { replace: true });
      }
    } catch (err) {
      const message =
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "Failed to save page";
      toast.error(message);
    }
  };

  const handleSaveDraft = () => persistPage("draft");
  const handlePublish = () => persistPage("published");

  const handleConfirmMeta = async () => {
    if (!pageMeta.title.trim()) {
      toast.error("A title is required to save this page");
      return;
    }
    setShowSettingsDialog(false);
    const status = pendingPublishAfterMeta ? "published" : "draft";
    setPendingPublishAfterMeta(false);
    await persistPage(status);
  };

  // ----- Local "Save as Template" --------------------------------------------------

  const handleSaveAsTemplate = () => {
    if (components.length === 0) {
      toast.error("Add some components before saving a template");
      return;
    }
    if (currentTemplateId) {
      const existing = templateStore.getById(currentTemplateId);
      if (existing) {
        templateStore.update(currentTemplateId, {
          components: [...components],
          theme: selectedTheme,
        });
        toast.success(`Template "${existing.name}" updated`);
        return;
      }
    }
    setSaveForm({ name: "", description: "" });
    setShowSaveDialog(true);
  };

  const handleSaveTemplate = () => {
    if (!saveForm.name.trim()) {
      toast.error("Please enter a template name");
      return;
    }
    const newTemplate = templateStore.create({
      name: saveForm.name,
      description: saveForm.description,
      components: [...components],
      theme: selectedTheme,
    });
    setCurrentTemplateId(newTemplate.id);
    setShowSaveDialog(false);
    toast.success(`Template "${saveForm.name}" saved locally`);
  };

  const handleNewPage = () => {
    if (components.length > 0) {
      if (
        !confirm(
          "Start a new page? Any unsaved changes to the current page will be lost."
        )
      ) {
        return;
      }
    }
    setComponents([]);
    setSelectedId(null);
    setCurrentPageId(null);
    setCurrentTemplateId(null);
    setPageMeta(EMPTY_META);
    setSelectedTheme("default");
    navigate("/blog-builder", { replace: true });
    setShowTemplates(true);
  };

  const isLoadingExisting = Boolean(pageIdFromUrl) && pageQuery.isLoading;
  const loadError =
    pageQuery.error instanceof ApiError && pageQuery.error.status === 404
      ? "Page not found."
      : pageQuery.error instanceof Error
        ? pageQuery.error.message
        : null;

  const isSaving = createPage.isPending || updatePage.isPending;
  const subtitle = currentPageId
    ? pageMeta.title
      ? `Editing "${pageMeta.title}"`
      : "Editing existing page"
    : "Design your blog with drag and drop";

  return (
    <AdminLayout title="Blog Builder" subtitle={subtitle}>
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <div className="flex gap-4 h-[calc(100vh-140px)]">
          {/* Left Panel - Components */}
          <div className="w-72 flex-shrink-0 bg-card border border-border rounded-lg overflow-hidden flex flex-col">
            <div className="p-3 border-b border-border">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search components..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 h-9"
                />
              </div>
            </div>
            <Tabs defaultValue="components" className="flex-1 flex flex-col min-h-0">
              <TabsList className="mx-3 mt-2 flex-shrink-0">
                <TabsTrigger value="components" className="flex-1">Components</TabsTrigger>
                <TabsTrigger value="theme" className="flex-1">Theme</TabsTrigger>
              </TabsList>
              <TabsContent value="components" className="flex-1 m-0 overflow-hidden">
                <ScrollArea className="h-full">
                  <div className="p-3">
                    <ComponentPalette searchQuery={searchQuery} />
                  </div>
                </ScrollArea>
              </TabsContent>
              <TabsContent value="theme" className="flex-1 m-0 overflow-hidden">
                <ScrollArea className="h-full">
                  <div className="p-3">
                    <ThemeSelector selectedTheme={selectedTheme} onSelect={handleThemeChange} />
                  </div>
                </ScrollArea>
              </TabsContent>
            </Tabs>
          </div>

          {/* Center - Canvas */}
          <div className="flex-1 flex flex-col min-w-0">
            <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
              <div className="flex gap-2">
                <Dialog open={showTemplates} onOpenChange={setShowTemplates}>
                  <DialogTrigger asChild>
                    <Button variant="outline" size="sm">
                      <LayoutTemplate className="h-4 w-4 mr-2" /> Templates
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col overflow-hidden">
                    <DialogHeader>
                      <DialogTitle>Choose a Template</DialogTitle>
                    </DialogHeader>
                    <TemplateSelector
                      onSelect={handleSelectTemplate}
                      onClose={() => setShowTemplates(false)}
                    />
                  </DialogContent>
                </Dialog>
                <Button variant="outline" size="sm" onClick={handleNewPage}>
                  New
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowSettingsDialog(true)}
                >
                  <SettingsIcon className="h-4 w-4 mr-2" /> Page settings
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowPreview(!showPreview)}
                >
                  <Eye className="h-4 w-4 mr-2" /> Preview
                </Button>
              </div>
              <div className="flex gap-2 items-center">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm">
                      More <ChevronDown className="ml-2 h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={handleSaveAsTemplate}>
                      <FileText className="h-4 w-4 mr-2" />
                      Save as template (local)
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleSaveDraft}
                  disabled={isSaving}
                >
                  {isSaving ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4 mr-2" />
                  )}
                  {currentPageId ? "Save draft" : "Save"}
                </Button>
                <Button size="sm" onClick={handlePublish} disabled={isSaving}>
                  {isSaving ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4 mr-2" />
                  )}
                  Publish
                </Button>
              </div>
            </div>

            <ScrollArea className="flex-1 bg-muted/30 rounded-lg p-4">
              <div
                id="blog-builder-canvas"
                className="mx-auto transition-colors duration-300"
                style={{
                  backgroundColor: "hsl(var(--background))",
                  color: "hsl(var(--foreground))",
                }}
              >
                {isLoadingExisting ? (
                  <div className="space-y-3 p-6">
                    <Skeleton className="h-8 w-1/2" />
                    <Skeleton className="h-32 w-full" />
                    <Skeleton className="h-24 w-full" />
                  </div>
                ) : loadError ? (
                  <div className="p-8 text-sm text-destructive">{loadError}</div>
                ) : (
                  <BuilderCanvas
                    components={components}
                    selectedId={selectedId}
                    onSelect={setSelectedId}
                    onDelete={handleDeleteComponent}
                  />
                )}
              </div>
            </ScrollArea>
          </div>

          {/* Right Panel - Properties */}
          <div className="w-80 flex-shrink-0 bg-card border border-border rounded-lg overflow-hidden">
            <PropertyPanel
              component={selectedComponent}
              onUpdate={handleUpdateComponent}
              onDelete={handleDeleteComponent}
            />
          </div>
        </div>

        <DragOverlay dropAnimation={null}>
          {activeDrag ? (
            <div className="flex items-center gap-2 rounded-lg border border-primary/60 bg-card px-3 py-2 shadow-xl cursor-grabbing">
              <div className="p-1.5 rounded-md bg-primary/10 text-primary">
                {activeDrag.icon}
              </div>
              <span className="text-sm font-medium">{activeDrag.label}</span>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {/* Page settings dialog (title / description / category) */}
      <Dialog open={showSettingsDialog} onOpenChange={setShowSettingsDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Page settings</DialogTitle>
            <DialogDescription>
              The slug is generated from the title on first save and stays
              stable as you keep editing.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Title *</Label>
              <Input
                value={pageMeta.title}
                onChange={(e) => setPageMeta({ ...pageMeta, title: e.target.value })}
                placeholder="My new blog page"
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={pageMeta.description}
                onChange={(e) =>
                  setPageMeta({ ...pageMeta, description: e.target.value })
                }
                placeholder="Short description used for SEO and previews"
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label>Category</Label>
              <Input
                value={pageMeta.category}
                onChange={(e) =>
                  setPageMeta({ ...pageMeta, category: e.target.value })
                }
                placeholder="optional"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowSettingsDialog(false);
                setPendingPublishAfterMeta(false);
              }}
            >
              Cancel
            </Button>
            <Button onClick={handleConfirmMeta} disabled={isSaving}>
              {pendingPublishAfterMeta ? "Save & publish" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Save Template Dialog (local) */}
      <Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save as template</DialogTitle>
            <DialogDescription>
              Templates are saved in your browser only. Use Save / Publish to
              persist a real page.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Template Name *</Label>
              <Input
                value={saveForm.name}
                onChange={(e) => setSaveForm({ ...saveForm, name: e.target.value })}
                placeholder="My Awesome Template"
              />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={saveForm.description}
                onChange={(e) =>
                  setSaveForm({ ...saveForm, description: e.target.value })
                }
                placeholder="A brief description of this template..."
                rows={3}
              />
            </div>
            <div className="text-sm text-muted-foreground">
              This template will include {components.length} component
              {components.length !== 1 ? "s" : ""} and the "{selectedTheme}" theme.
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSaveDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveTemplate}>Save Template</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Full-Screen Preview */}
      {showPreview && (
        <div className="fixed inset-0 z-[100] bg-background">
          <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 border-b bg-background/95 backdrop-blur">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-3">
                <Eye className="h-5 w-5 text-primary" />
                <div>
                  <h2 className="font-semibold">Preview Mode</h2>
                  <p className="text-xs text-muted-foreground">
                    Viewing your page as it will appear on the live site
                  </p>
                </div>
              </div>
              <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-md bg-muted/50 border">
                <Monitor className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-xs font-medium text-muted-foreground">Full Width</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowPreview(false)}
                className="gap-2"
              >
                <X className="h-4 w-4" />
                Close
              </Button>
              <div className="text-xs text-muted-foreground hidden sm:block">
                Press <kbd className="px-1.5 py-0.5 rounded bg-muted border text-[10px] font-mono">ESC</kbd> to close
              </div>
            </div>
          </div>

          <div className="h-[calc(100vh-73px)] overflow-y-auto bg-muted/20">
            <div
              id="full-screen-preview"
              className="min-h-full max-w-[1920px] mx-auto"
              style={{
                backgroundColor: "hsl(var(--background))",
                color: "hsl(var(--foreground))",
              }}
            >
              {components.length === 0 ? (
                <div className="flex items-center justify-center h-full">
                  <div className="text-center p-8">
                    <Eye className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-50" />
                    <p className="text-lg text-muted-foreground mb-2">
                      No components to preview
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Add some components to see how your page will look
                    </p>
                  </div>
                </div>
              ) : (
                <div className="w-full">
                  {components
                    .filter(
                      (component) =>
                        !(component.props?.style as { hidden?: boolean } | undefined)?.hidden
                    )
                    .map((component) => (
                      <div key={component.id}>
                        <ComponentPreview component={component} isSelected={false} />
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default BlogBuilder;
