import { useState, useCallback, useEffect } from "react";
import { DndContext, DragEndEvent, DragOverlay, DragStartEvent, pointerWithin, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { ComponentPalette } from "@/components/blog-builder/ComponentPalette";
import { BuilderCanvas } from "@/components/blog-builder/BuilderCanvas";
import { PropertyPanel } from "@/components/blog-builder/PropertyPanel";
import { TemplateSelector } from "@/components/blog-builder/TemplateSelector";
import { ThemeSelector, themes } from "@/components/blog-builder/ThemeSelector";
import { ComponentPreview } from "@/components/blog-builder/ComponentPreview";
import { BlogComponent, ComponentType, Theme } from "@/components/blog-builder/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Search, Eye, Save, Upload, LayoutTemplate, Palette, X, Monitor } from "lucide-react";
import { toast } from "sonner";
import { templateStore } from "@/lib/templateStore";

const BlogBuilder = () => {
  const [components, setComponents] = useState<BlogComponent[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedTheme, setSelectedTheme] = useState("default");
  const [showPreview, setShowPreview] = useState(false);
  const [showTemplates, setShowTemplates] = useState(true);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [currentTemplateId, setCurrentTemplateId] = useState<string | null>(null);
  const [saveForm, setSaveForm] = useState({
    name: "",
    description: "",
  });

  // Configure drag sensors to prevent slow dragging and unwanted scroll
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8, // Require 8px movement before drag starts
      },
    })
  );

  // Find selected component (including nested ones)
  const findComponent = (id: string | null): BlogComponent | null => {
    if (!id) return null;
    
    // Search in main components
    const mainComponent = components.find(c => c.id === id);
    if (mainComponent) return mainComponent;
    
    // Search in nested components
    for (const component of components) {
      if (component.type === 'two-column-layout') {
        const leftContent = (component.props.leftContent as BlogComponent[]) || [];
        const rightContent = (component.props.rightContent as BlogComponent[]) || [];
        
        const found = [...leftContent, ...rightContent].find(c => c.id === id);
        if (found) return found;
      }
    }
    
    return null;
  };

  const selectedComponent = findComponent(selectedId);

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);

    if (!over) return;

    const activeData = active.data.current;
    const overId = over.id as string;
    
    // Adding new component from palette
    if (activeData?.isNew) {
      const type = activeData.type as ComponentType;
      const newComponent: BlogComponent = {
        id: `${type}-${Date.now()}`,
        type,
        props: type === 'two-column-layout' ? { leftContent: [], rightContent: [] } : {},
        order: components.length,
      };

      // Check if dropping into a nested zone (two-column layout)
      if (overId.includes('-left') || overId.includes('-right')) {
        const parentId = overId.split('-')[0];
        const zone = overId.includes('-left') ? 'leftContent' : 'rightContent';
        
        setComponents(prev => prev.map(c => {
          if (c.id === parentId && c.type === 'two-column-layout') {
            const content = (c.props[zone] as BlogComponent[]) || [];
            return {
              ...c,
              props: {
                ...c.props,
                [zone]: [...content, newComponent],
              },
            };
          }
          return c;
        }));
        setSelectedId(newComponent.id);
        return;
      }

      // Adding to main canvas
      if (overId === 'canvas') {
        setComponents([...components, newComponent]);
        setSelectedId(newComponent.id);
        return;
      }
    }

    // Reordering existing components
    if (active.id !== over.id) {
      setComponents((items) => {
        const oldIndex = items.findIndex(i => i.id === active.id);
        const newIndex = items.findIndex(i => i.id === over.id);
        if (oldIndex !== -1 && newIndex !== -1) {
          return arrayMove(items, oldIndex, newIndex);
        }
        return items;
      });
    }
  };

  const handleUpdateComponent = useCallback((id: string, props: Record<string, unknown>) => {
    setComponents(prev => prev.map(c => {
      // Update main component
      if (c.id === id) {
        return { ...c, props };
      }
      
      // Update nested components in two-column layouts
      if (c.type === 'two-column-layout') {
        const leftContent = (c.props.leftContent as BlogComponent[]) || [];
        const rightContent = (c.props.rightContent as BlogComponent[]) || [];
        
        const updatedLeft = leftContent.map(item => 
          item.id === id ? { ...item, props } : item
        );
        const updatedRight = rightContent.map(item => 
          item.id === id ? { ...item, props } : item
        );
        
        if (JSON.stringify(leftContent) !== JSON.stringify(updatedLeft) || 
            JSON.stringify(rightContent) !== JSON.stringify(updatedRight)) {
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
    }));
  }, []);

  const handleDeleteComponent = useCallback((id: string) => {
    // First try to delete from main components
    const mainComponent = components.find(c => c.id === id);
    if (mainComponent) {
      setComponents(prev => prev.filter(c => c.id !== id));
      if (selectedId === id) setSelectedId(null);
      return;
    }

    // If not found, search in nested components (two-column layouts)
    setComponents(prev => prev.map(c => {
      if (c.type === 'two-column-layout') {
        const leftContent = (c.props.leftContent as BlogComponent[]) || [];
        const rightContent = (c.props.rightContent as BlogComponent[]) || [];
        
        return {
          ...c,
          props: {
            ...c.props,
            leftContent: leftContent.filter(item => item.id !== id),
            rightContent: rightContent.filter(item => item.id !== id),
          },
        };
      }
      return c;
    }));
    
    if (selectedId === id) setSelectedId(null);
  }, [selectedId, components]);

  // Listen for nested component events
  useEffect(() => {
    const handleNestedSelect = (e: Event) => {
      const customEvent = e as CustomEvent;
      setSelectedId(customEvent.detail.id);
    };

    const handleNestedDelete = (e: Event) => {
      const customEvent = e as CustomEvent;
      handleDeleteComponent(customEvent.detail.id);
    };

    window.addEventListener('component-select', handleNestedSelect);
    window.addEventListener('component-delete', handleNestedDelete);

    return () => {
      window.removeEventListener('component-select', handleNestedSelect);
      window.removeEventListener('component-delete', handleNestedDelete);
    };
  }, [handleDeleteComponent]);

  // Apply theme to preview when it opens
  useEffect(() => {
    if (showPreview) {
      const previewElement = document.getElementById('full-screen-preview');
      const currentTheme = themes.find(t => t.id === selectedTheme);
      
      if (previewElement && currentTheme) {
        // Small delay to ensure element is rendered
        setTimeout(() => {
          applyThemeToElement(previewElement, currentTheme);
        }, 0);
      }

      // Add keyboard shortcut to close preview (ESC key)
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          setShowPreview(false);
        }
      };

      window.addEventListener('keydown', handleKeyDown);
      return () => {
        window.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [showPreview, selectedTheme]);

  const handleSelectTemplate = (templateComponents: BlogComponent[], templateId?: string) => {
    setComponents(templateComponents);
    setCurrentTemplateId(templateId || null);
    setShowTemplates(false);
  };

  const applyThemeToElement = (element: HTMLElement, theme: Theme) => {
    // Apply CSS variables to the element
    element.style.setProperty('--primary', theme.colors.primary);
    element.style.setProperty('--secondary', theme.colors.secondary);
    element.style.setProperty('--background', theme.colors.background);
    element.style.setProperty('--foreground', theme.colors.text);
    element.style.setProperty('--accent', theme.colors.accent);
    
    // Apply font families
    if (theme.fonts.heading === 'serif') {
      element.style.setProperty('--font-heading', 'Lora, serif');
    } else {
      element.style.setProperty('--font-heading', 'Inter, sans-serif');
    }
    
    if (theme.fonts.body === 'serif') {
      element.style.setProperty('--font-body', 'Lora, serif');
    } else {
      element.style.setProperty('--font-body', 'Inter, sans-serif');
    }
  };

  const handleThemeChange = (theme: Theme) => {
    setSelectedTheme(theme.id);
    
    // Apply theme to the canvas preview area
    const canvasElement = document.getElementById('blog-builder-canvas');
    if (canvasElement) {
      applyThemeToElement(canvasElement, theme);
    }
    
    // Apply theme to full-screen preview if open
    const previewElement = document.getElementById('full-screen-preview');
    if (previewElement) {
      applyThemeToElement(previewElement, theme);
    }
    
    toast.success(`Theme "${theme.name}" applied`);
  };

  const handleSave = () => {
    if (components.length === 0) {
      toast.error("Please add some components before saving");
      return;
    }

    // If editing existing template, update it
    if (currentTemplateId) {
      const existing = templateStore.getById(currentTemplateId);
      if (existing) {
        templateStore.update(currentTemplateId, {
          components: [...components],
          theme: selectedTheme,
        });
        toast.success(`Template "${existing.name}" updated successfully!`);
        return;
      }
    }

    // Otherwise, show save dialog for new template
    setSaveForm({
      name: "",
      description: "",
    });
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
    toast.success(`Template "${saveForm.name}" saved successfully!`);
  };

  const handleNewTemplate = () => {
    if (components.length > 0) {
      if (confirm("Start a new template? Your current work will be cleared.")) {
        setComponents([]);
        setSelectedId(null);
        setCurrentTemplateId(null);
        setSelectedTheme("default");
        toast.success("Started new template");
      }
    }
  };

  const handlePublish = () => {
    if (components.length === 0) {
      toast.error("Please add some components before publishing");
      return;
    }
    toast.success("Blog published!");
  };

  return (
    <AdminLayout title="Blog Builder" subtitle="Design your blog with drag and drop">
      <DndContext
        sensors={sensors}
        collisionDetection={pointerWithin}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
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
            <div className="flex items-center justify-between mb-3">
              <div className="flex gap-2">
                <Dialog open={showTemplates} onOpenChange={setShowTemplates}>
                  <DialogTrigger asChild>
                    <Button variant="outline" size="sm">
                      <LayoutTemplate className="h-4 w-4 mr-2" /> Templates
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-4xl">
                    <DialogHeader>
                      <DialogTitle>Choose a Template</DialogTitle>
                    </DialogHeader>
                    <TemplateSelector onSelect={handleSelectTemplate} onClose={() => setShowTemplates(false)} />
                  </DialogContent>
                </Dialog>
                <Button variant="outline" size="sm" onClick={handleNewTemplate}>
                  New
                </Button>
                <Button variant="outline" size="sm" onClick={() => setShowPreview(!showPreview)}>
                  <Eye className="h-4 w-4 mr-2" /> Preview
                </Button>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={handleSave}>
                  <Save className="h-4 w-4 mr-2" /> 
                  {currentTemplateId ? "Update" : "Save"}
                </Button>
                <Button size="sm" onClick={handlePublish}>
                  <Upload className="h-4 w-4 mr-2" /> Publish
                </Button>
              </div>
            </div>
            <ScrollArea className="flex-1 bg-muted/30 rounded-lg p-4">
              <div 
                id="blog-builder-canvas"
                className="mx-auto transition-colors duration-300"
                style={{
                  backgroundColor: 'hsl(var(--background))',
                  color: 'hsl(var(--foreground))',
                }}
              >
                <BuilderCanvas
                  components={components}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  onDelete={handleDeleteComponent}
                />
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
      </DndContext>

      {/* Save Template Dialog */}
      <Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save Template</DialogTitle>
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
                onChange={(e) => setSaveForm({ ...saveForm, description: e.target.value })}
                placeholder="A brief description of this template..."
                rows={3}
              />
            </div>
            <div className="text-sm text-muted-foreground">
              This template will include {components.length} component{components.length !== 1 ? 's' : ''} and the "{selectedTheme}" theme.
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSaveDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveTemplate}>
              Save Template
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Full-Screen Preview */}
      {showPreview && (
        <div className="fixed inset-0 z-[100] bg-background">
          {/* Preview Header */}
          <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 border-b bg-background/95 backdrop-blur">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-3">
                <Eye className="h-5 w-5 text-primary" />
                <div>
                  <h2 className="font-semibold">Preview Mode</h2>
                  <p className="text-xs text-muted-foreground">Viewing your template as it will appear on the live site</p>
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

          {/* Preview Content */}
          <div className="h-[calc(100vh-73px)] overflow-y-auto bg-muted/20">
            <div 
              id="full-screen-preview"
              className="min-h-full max-w-[1920px] mx-auto"
              style={{
                backgroundColor: 'hsl(var(--background))',
                color: 'hsl(var(--foreground))',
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
                  {components.map((component) => (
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
