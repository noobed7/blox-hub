import { useState } from "react";
import { BlogComponent, ComponentType } from "./types";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Trash2, Plus, X, ImageIcon, Menu } from "lucide-react";
import { RichTextEditor } from "./RichTextEditor";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { MediaPicker } from "@/components/media/MediaPicker";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface PropertyPanelProps {
  component: BlogComponent | null;
  onUpdate: (id: string, props: Record<string, unknown>) => void;
  onDelete: (id: string) => void;
}

export const PropertyPanel = ({ component, onUpdate, onDelete }: PropertyPanelProps) => {
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [mediaPickerTarget, setMediaPickerTarget] = useState<string>('');

  if (!component) {
    return (
      <div className="h-full flex items-center justify-center text-muted-foreground text-sm p-4 text-center">
        <p>Select a component to edit its properties</p>
      </div>
    );
  }

  const updateProp = (key: string, value: unknown) => {
    onUpdate(component.id, { ...component.props, [key]: value });
  };

  const openMediaPicker = (targetProp: string) => {
    setMediaPickerTarget(targetProp);
    setShowMediaPicker(true);
  };

  const renderProperties = () => {
    switch (component.type) {
      case 'header':
        return (
          <>
            <div className="space-y-2">
              <Label>Site Title</Label>
              <Input
                value={(component.props.title as string) || ''}
                onChange={(e) => updateProp('title', e.target.value)}
                placeholder="My Blog"
              />
            </div>
            <div className="space-y-2">
              <Label>Title Font Size</Label>
              <Select
                value={(component.props.titleSize as string) || 'xl'}
                onValueChange={(val) => updateProp('titleSize', val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sm">Small</SelectItem>
                  <SelectItem value="base">Medium</SelectItem>
                  <SelectItem value="lg">Large</SelectItem>
                  <SelectItem value="xl">Extra Large</SelectItem>
                  <SelectItem value="2xl">2X Large</SelectItem>
                  <SelectItem value="3xl">3X Large</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Title Font Family</Label>
              <Select
                value={(component.props.titleFont as string) || 'heading'}
                onValueChange={(val) => updateProp('titleFont', val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="heading">Heading Font</SelectItem>
                  <SelectItem value="body">Body Font</SelectItem>
                  <SelectItem value="mono">Monospace</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Title Color</Label>
              <div className="flex gap-2">
                <Input
                  type="color"
                  value={(component.props.titleColor as string) || '#000000'}
                  onChange={(e) => updateProp('titleColor', e.target.value)}
                  className="w-20 h-10 cursor-pointer"
                />
                <Input
                  value={(component.props.titleColor as string) || '#000000'}
                  onChange={(e) => updateProp('titleColor', e.target.value)}
                  placeholder="#000000"
                  className="flex-1"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Title Alignment</Label>
              <Select
                value={(component.props.titleAlign as string) || 'left'}
                onValueChange={(val) => updateProp('titleAlign', val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="left">Left</SelectItem>
                  <SelectItem value="center">Center</SelectItem>
                  <SelectItem value="right">Right</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Separator />
            <div className="space-y-2">
              <Label>Logo Image</Label>
              {component.props.logo && (
                <div className="relative w-full h-20 rounded-lg border bg-muted/30 flex items-center justify-center overflow-hidden mb-2">
                  <img 
                    src={component.props.logo as string} 
                    alt="Logo preview"
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
              )}
              <div className="flex gap-2">
                <Input
                  value={(component.props.logo as string) || ''}
                  onChange={(e) => updateProp('logo', e.target.value)}
                  placeholder="https://... or upload"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => openMediaPicker('logo')}
                >
                  <ImageIcon className="h-4 w-4" />
                </Button>
              </div>
              {component.props.logo && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full text-destructive hover:text-destructive"
                  onClick={() => updateProp('logo', '')}
                >
                  Remove Logo
                </Button>
              )}
            </div>
            <div className="space-y-2">
              <Label>Logo Size</Label>
              <Select
                value={(component.props.logoSize as string) || 'md'}
                onValueChange={(val) => updateProp('logoSize', val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sm">Small (24px)</SelectItem>
                  <SelectItem value="md">Medium (32px)</SelectItem>
                  <SelectItem value="lg">Large (40px)</SelectItem>
                  <SelectItem value="xl">Extra Large (48px)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Separator />
            <div className="space-y-4">
              <Label className="text-base font-semibold">Layout Width Distribution</Label>
              <div className="space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm">Left Section: {(component.props.leftWidth as number) || 20}%</Label>
                  </div>
                  <Slider
                    value={[(component.props.leftWidth as number) || 20]}
                    onValueChange={([val]) => updateProp('leftWidth', val)}
                    min={0}
                    max={50}
                    step={5}
                    className="w-full"
                  />
                  <p className="text-xs text-muted-foreground">Menu icon / Left content</p>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm">Center Section: {(component.props.centerWidth as number) || 60}%</Label>
                  </div>
                  <Slider
                    value={[(component.props.centerWidth as number) || 60]}
                    onValueChange={([val]) => updateProp('centerWidth', val)}
                    min={20}
                    max={100}
                    step={5}
                    className="w-full"
                  />
                  <p className="text-xs text-muted-foreground">Logo + Title area</p>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm">Right Section: {(component.props.rightWidth as number) || 20}%</Label>
                  </div>
                  <Slider
                    value={[(component.props.rightWidth as number) || 20]}
                    onValueChange={([val]) => updateProp('rightWidth', val)}
                    min={0}
                    max={50}
                    step={5}
                    className="w-full"
                  />
                  <p className="text-xs text-muted-foreground">Search / Right content</p>
                </div>
              </div>
              <div className="p-3 bg-muted/50 rounded-lg text-xs text-muted-foreground">
                <p className="font-medium mb-1">💡 Tip:</p>
                <p>Adjust the widths to control spacing. For centered layout, set left and right to equal values (e.g., 20% each).</p>
              </div>
            </div>
            <Separator />
            <div className="space-y-2">
              <Label>Logo Spacing</Label>
              <Select
                value={(component.props.logoSpacing as string) || 'normal'}
                onValueChange={(val) => updateProp('logoSpacing', val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="tight">Tight (0.5rem)</SelectItem>
                  <SelectItem value="normal">Normal (0.75rem)</SelectItem>
                  <SelectItem value="relaxed">Relaxed (1rem)</SelectItem>
                  <SelectItem value="loose">Loose (1.5rem)</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Space between logo and title</p>
            </div>
            <Separator />
            <div className="space-y-2">
              <Label>Background Color</Label>
              <div className="flex gap-2">
                <Input
                  type="color"
                  value={(component.props.backgroundColor as string) || '#ffffff'}
                  onChange={(e) => updateProp('backgroundColor', e.target.value)}
                  className="w-20 h-10 cursor-pointer"
                />
                <Input
                  value={(component.props.backgroundColor as string) || '#ffffff'}
                  onChange={(e) => updateProp('backgroundColor', e.target.value)}
                  placeholder="#ffffff"
                  className="flex-1"
                />
              </div>
            </div>
            <Separator />
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-base font-semibold">Navigation Menu</Label>
                  <p className="text-xs text-muted-foreground mt-1">
                    Items shown when menu icon is clicked
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const navItems = (component.props.navItems as { label: string; link: string }[]) || [];
                    updateProp('navItems', [...navItems, { label: 'New Item', link: '#' }]);
                  }}
                >
                  <Plus className="h-3 w-3 mr-1" /> Add Item
                </Button>
              </div>
              
              {((component.props.navItems as { label: string; link: string }[]) || []).length > 0 ? (
                <ScrollArea className="h-[300px] pr-3">
                  <div className="space-y-3">
                    {((component.props.navItems as { label: string; link: string }[]) || []).map((item, i) => (
                      <div key={i} className="p-3 border rounded-lg space-y-2 bg-muted/30">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold">
                              {i + 1}
                            </div>
                            <Label className="text-xs font-semibold">Menu Item</Label>
                          </div>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10"
                            onClick={() => {
                              const navItems = (component.props.navItems as { label: string; link: string }[]) || [];
                              updateProp('navItems', navItems.filter((_, idx) => idx !== i));
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                        <div className="space-y-2">
                          <div>
                            <Label className="text-xs text-muted-foreground">Display Text</Label>
                            <Input
                              value={item.label}
                              onChange={(e) => {
                                const navItems = [...((component.props.navItems as { label: string; link: string }[]) || [])];
                                navItems[i].label = e.target.value;
                                updateProp('navItems', navItems);
                              }}
                              placeholder="e.g., Рецепти, About, Contact"
                              className="mt-1"
                            />
                          </div>
                          <div>
                            <Label className="text-xs text-muted-foreground">Link URL</Label>
                            <Input
                              value={item.link}
                              onChange={(e) => {
                                const navItems = [...((component.props.navItems as { label: string; link: string }[]) || [])];
                                navItems[i].link = e.target.value;
                                updateProp('navItems', navItems);
                              }}
                              placeholder="e.g., /recipes, /about, #contact"
                              className="mt-1"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              ) : (
                <div className="border-2 border-dashed rounded-lg p-6 text-center">
                  <Menu className="h-10 w-10 mx-auto mb-3 text-muted-foreground opacity-50" />
                  <p className="text-sm font-medium text-muted-foreground mb-1">
                    No navigation items yet
                  </p>
                  <p className="text-xs text-muted-foreground mb-3">
                    Add menu items to display in the mobile menu
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      updateProp('navItems', [
                        { label: 'Home', link: '/' },
                        { label: 'About', link: '/about' },
                        { label: 'Contact', link: '/contact' }
                      ]);
                    }}
                  >
                    <Plus className="h-3 w-3 mr-1" /> Add Default Items
                  </Button>
                </div>
              )}
              
              {((component.props.navItems as { label: string; link: string }[]) || []).length > 0 && (
                <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg text-xs">
                  <span className="text-muted-foreground">
                    Total items: <span className="font-semibold text-foreground">
                      {((component.props.navItems as { label: string; link: string }[]) || []).length}
                    </span>
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 text-destructive hover:text-destructive"
                    onClick={() => {
                      if (confirm('Remove all navigation items?')) {
                        updateProp('navItems', []);
                      }
                    }}
                  >
                    Clear All
                  </Button>
                </div>
              )}
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <Label>Show Menu Icon</Label>
              <Switch
                checked={(component.props.showMenu as boolean) ?? true}
                onCheckedChange={(val) => updateProp('showMenu', val)}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label>Show Search</Label>
              <Switch
                checked={(component.props.showSearch as boolean) ?? true}
                onCheckedChange={(val) => updateProp('showSearch', val)}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label>Sticky Header</Label>
              <Switch
                checked={(component.props.sticky as boolean) ?? false}
                onCheckedChange={(val) => updateProp('sticky', val)}
              />
            </div>
          </>
        );

      case 'hero':
        return (
          <>
            <div className="space-y-2">
              <Label>Title</Label>
              <Input
                value={(component.props.title as string) || ''}
                onChange={(e) => updateProp('title', e.target.value)}
                placeholder="Welcome to Our Blog"
              />
            </div>
            <div className="space-y-2">
              <Label>Subtitle</Label>
              <Textarea
                value={(component.props.subtitle as string) || ''}
                onChange={(e) => updateProp('subtitle', e.target.value)}
                placeholder="Discover amazing content"
                rows={2}
              />
            </div>
            <div className="space-y-2">
              <Label>Background Image URL</Label>
              <div className="flex gap-2">
                <Input
                  value={(component.props.backgroundImage as string) || ''}
                  onChange={(e) => updateProp('backgroundImage', e.target.value)}
                  placeholder="https://..."
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => openMediaPicker('backgroundImage')}
                >
                  <ImageIcon className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Overlay Opacity: {Math.round(((component.props.overlayOpacity as number) || 0.6) * 100)}%</Label>
              <Slider
                value={[(component.props.overlayOpacity as number) || 0.6]}
                onValueChange={([val]) => updateProp('overlayOpacity', val)}
                min={0}
                max={1}
                step={0.1}
              />
            </div>
            <div className="space-y-2">
              <Label>Alignment</Label>
              <Select
                value={(component.props.alignment as string) || 'center'}
                onValueChange={(val) => updateProp('alignment', val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="left">Left</SelectItem>
                  <SelectItem value="center">Center</SelectItem>
                  <SelectItem value="right">Right</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between">
              <Label>Show Search</Label>
              <Switch
                checked={(component.props.showSearch as boolean) ?? true}
                onCheckedChange={(val) => updateProp('showSearch', val)}
              />
            </div>
          </>
        );

      case 'navigation':
        const navItems = (component.props.items as { label: string; link: string }[]) || [];
        return (
          <>
            <div className="space-y-2">
              <Label>Alignment</Label>
              <Select
                value={(component.props.alignment as string) || 'left'}
                onValueChange={(val) => updateProp('alignment', val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="left">Left</SelectItem>
                  <SelectItem value="center">Center</SelectItem>
                  <SelectItem value="right">Right</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Separator />
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Menu Items</Label>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    updateProp('items', [...navItems, { label: 'New Item', link: '#' }]);
                  }}
                >
                  <Plus className="h-3 w-3 mr-1" /> Add
                </Button>
              </div>
              <div className="space-y-2">
                {navItems.map((item, i) => (
                  <div key={i} className="flex gap-2 items-center">
                    <Input
                      value={item.label}
                      onChange={(e) => {
                        const updated = [...navItems];
                        updated[i].label = e.target.value;
                        updateProp('items', updated);
                      }}
                      placeholder="Label"
                      className="flex-1"
                    />
                    <Input
                      value={item.link}
                      onChange={(e) => {
                        const updated = [...navItems];
                        updated[i].link = e.target.value;
                        updateProp('items', updated);
                      }}
                      placeholder="Link"
                      className="flex-1"
                    />
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => {
                        updateProp('items', navItems.filter((_, idx) => idx !== i));
                      }}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </>
        );

      case 'text-block':
        return (
          <>
            <div className="space-y-2">
              <Label>Content Width</Label>
              <Select
                value={(component.props.maxWidth as string) || 'full'}
                onValueChange={(val) => updateProp('maxWidth', val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="full">Full Width</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="narrow">Narrow</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Content</Label>
              <RichTextEditor
                content={(component.props.content as string) || ''}
                onChange={(val) => updateProp('content', val)}
                minHeight="200px"
              />
            </div>
          </>
        );

      case 'image-block':
        return (
          <>
            <div className="space-y-2">
              <Label>Image URL</Label>
              <div className="flex gap-2">
                <Input
                  value={(component.props.src as string) || ''}
                  onChange={(e) => updateProp('src', e.target.value)}
                  placeholder="https://..."
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => openMediaPicker('src')}
                >
                  <ImageIcon className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Alt Text</Label>
              <Input
                value={(component.props.alt as string) || ''}
                onChange={(e) => updateProp('alt', e.target.value)}
                placeholder="Image description"
              />
            </div>
            <div className="space-y-2">
              <Label>Caption</Label>
              <Input
                value={(component.props.caption as string) || ''}
                onChange={(e) => updateProp('caption', e.target.value)}
                placeholder="Optional caption"
              />
            </div>
            <div className="space-y-2">
              <Label>Size</Label>
              <Select
                value={(component.props.size as string) || 'large'}
                onValueChange={(val) => updateProp('size', val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="small">Small</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="large">Large</SelectItem>
                  <SelectItem value="full">Full Width</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Alignment</Label>
              <Select
                value={(component.props.alignment as string) || 'center'}
                onValueChange={(val) => updateProp('alignment', val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="left">Left</SelectItem>
                  <SelectItem value="center">Center</SelectItem>
                  <SelectItem value="right">Right</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </>
        );

      case 'image-gallery':
        const galleryImages = (component.props.images as { src: string; alt: string; category: string }[]) || [];
        return (
          <>
            <div className="space-y-2">
              <Label>Columns</Label>
              <Select
                value={String((component.props.columns as number) || 4)}
                onValueChange={(val) => updateProp('columns', parseInt(val))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="2">2 Columns</SelectItem>
                  <SelectItem value="3">3 Columns</SelectItem>
                  <SelectItem value="4">4 Columns</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between">
              <Label>Show Overlay</Label>
              <Switch
                checked={(component.props.showOverlay as boolean) ?? true}
                onCheckedChange={(val) => updateProp('showOverlay', val)}
              />
            </div>
            <Separator />
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Gallery Images</Label>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    updateProp('images', [...galleryImages, { src: '', alt: '', category: '' }]);
                  }}
                >
                  <Plus className="h-3 w-3 mr-1" /> Add
                </Button>
              </div>
              <div className="space-y-3">
                {galleryImages.map((img, i) => (
                  <div key={i} className="p-3 border rounded-lg space-y-2">
                    <div className="flex gap-2">
                      <Input
                        value={img.src}
                        onChange={(e) => {
                          const updated = [...galleryImages];
                          updated[i].src = e.target.value;
                          updateProp('images', updated);
                        }}
                        placeholder="Image URL"
                        className="flex-1"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => {
                          setMediaPickerTarget(`images.${i}.src`);
                          setShowMediaPicker(true);
                        }}
                      >
                        <ImageIcon className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => {
                          updateProp('images', galleryImages.filter((_, idx) => idx !== i));
                        }}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                    <Input
                      value={img.alt}
                      onChange={(e) => {
                        const updated = [...galleryImages];
                        updated[i].alt = e.target.value;
                        updateProp('images', updated);
                      }}
                      placeholder="Alt text"
                    />
                    <Input
                      value={img.category}
                      onChange={(e) => {
                        const updated = [...galleryImages];
                        updated[i].category = e.target.value;
                        updateProp('images', updated);
                      }}
                      placeholder="Category"
                    />
                  </div>
                ))}
              </div>
            </div>
          </>
        );

      case 'category-cards':
        const categories = (component.props.categories as { name: string; image: string; link: string; description?: string }[]) || [];
        return (
          <>
            <div className="space-y-2">
              <Label>Columns</Label>
              <Select
                value={String((component.props.columns as number) || 3)}
                onValueChange={(val) => updateProp('columns', parseInt(val))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="2">2 Columns</SelectItem>
                  <SelectItem value="3">3 Columns</SelectItem>
                  <SelectItem value="4">4 Columns</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Separator />
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Categories</Label>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    updateProp('categories', [...categories, { name: 'New Category', image: '', link: '#', description: '' }]);
                  }}
                >
                  <Plus className="h-3 w-3 mr-1" /> Add
                </Button>
              </div>
              <div className="space-y-3">
                {categories.map((cat, i) => (
                  <div key={i} className="p-3 border rounded-lg space-y-2">
                    <div className="flex items-center justify-between mb-2">
                      <Label className="text-xs font-semibold">Category {i + 1}</Label>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-6 w-6"
                        onClick={() => {
                          updateProp('categories', categories.filter((_, idx) => idx !== i));
                        }}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                    <Input
                      value={cat.name}
                      onChange={(e) => {
                        const updated = [...categories];
                        updated[i].name = e.target.value;
                        updateProp('categories', updated);
                      }}
                      placeholder="Category name"
                    />
                    <div className="flex gap-2">
                      <Input
                        value={cat.image}
                        onChange={(e) => {
                          const updated = [...categories];
                          updated[i].image = e.target.value;
                          updateProp('categories', updated);
                        }}
                        placeholder="Image URL"
                        className="flex-1"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => {
                          setMediaPickerTarget(`categories.${i}.image`);
                          setShowMediaPicker(true);
                        }}
                      >
                        <ImageIcon className="h-4 w-4" />
                      </Button>
                    </div>
                    <Input
                      value={cat.link}
                      onChange={(e) => {
                        const updated = [...categories];
                        updated[i].link = e.target.value;
                        updateProp('categories', updated);
                      }}
                      placeholder="Link URL"
                    />
                    <Textarea
                      value={cat.description || ''}
                      onChange={(e) => {
                        const updated = [...categories];
                        updated[i].description = e.target.value;
                        updateProp('categories', updated);
                      }}
                      placeholder="Description (optional)"
                      rows={2}
                    />
                  </div>
                ))}
              </div>
            </div>
          </>
        );

      case 'blog-list':
        return (
          <>
            <div className="space-y-2">
              <Label>Layout</Label>
              <Select
                value={(component.props.layout as string) || 'list'}
                onValueChange={(val) => updateProp('layout', val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="list">List</SelectItem>
                  <SelectItem value="grid">Grid</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between">
              <Label>Show Image</Label>
              <Switch
                checked={(component.props.showImage as boolean) ?? true}
                onCheckedChange={(val) => updateProp('showImage', val)}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label>Show Excerpt</Label>
              <Switch
                checked={(component.props.showExcerpt as boolean) ?? true}
                onCheckedChange={(val) => updateProp('showExcerpt', val)}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label>Show Category</Label>
              <Switch
                checked={(component.props.showCategory as boolean) ?? true}
                onCheckedChange={(val) => updateProp('showCategory', val)}
              />
            </div>
            <div className="space-y-2">
              <Label>Posts Per Page: {(component.props.postsPerPage as number) || 10}</Label>
              <Slider
                value={[(component.props.postsPerPage as number) || 10]}
                onValueChange={([val]) => updateProp('postsPerPage', val)}
                min={3}
                max={20}
                step={1}
              />
            </div>
          </>
        );

      case 'newsletter':
        return (
          <>
            <div className="space-y-2">
              <Label>Title</Label>
              <Input
                value={(component.props.title as string) || ''}
                onChange={(e) => updateProp('title', e.target.value)}
                placeholder="Sign up for updates"
              />
            </div>
            <div className="space-y-2">
              <Label>Subtitle</Label>
              <Textarea
                value={(component.props.subtitle as string) || ''}
                onChange={(e) => updateProp('subtitle', e.target.value)}
                placeholder="Get the latest news..."
                rows={2}
              />
            </div>
            <div className="space-y-2">
              <Label>Button Text</Label>
              <Input
                value={(component.props.buttonText as string) || ''}
                onChange={(e) => updateProp('buttonText', e.target.value)}
                placeholder="Sign Up"
              />
            </div>
          </>
        );

      case 'author-bio':
        const authorSocialLinks = (component.props.socialLinks as { platform: string; url: string }[]) || [];
        
        return (
          <>
            <div className="space-y-2">
              <Label>Layout</Label>
              <Select
                value={(component.props.layout as string) || 'responsive'}
                onValueChange={(val) => updateProp('layout', val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="horizontal">Horizontal (Side by Side)</SelectItem>
                  <SelectItem value="vertical">Vertical (Stacked)</SelectItem>
                  <SelectItem value="responsive">Responsive (Auto)</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Responsive layout adapts to screen size
              </p>
            </div>
            
            <Separator />
            
            <div className="space-y-2">
              <Label>Author Name</Label>
              <Input
                value={(component.props.name as string) || ''}
                onChange={(e) => updateProp('name', e.target.value)}
                placeholder="John Doe"
              />
            </div>
            
            <div className="space-y-2">
              <Label>Name Size</Label>
              <Select
                value={(component.props.nameSize as string) || 'lg'}
                onValueChange={(val) => updateProp('nameSize', val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sm">Small</SelectItem>
                  <SelectItem value="base">Base</SelectItem>
                  <SelectItem value="lg">Large</SelectItem>
                  <SelectItem value="xl">Extra Large</SelectItem>
                  <SelectItem value="2xl">2X Large</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <Label>Name Color</Label>
              <Input
                type="color"
                value={(component.props.nameColor as string) || '#000000'}
                onChange={(e) => updateProp('nameColor', e.target.value)}
              />
            </div>
            
            <Separator />
            
            <div className="space-y-2">
              <Label>Bio</Label>
              <Textarea
                value={(component.props.bio as string) || ''}
                onChange={(e) => updateProp('bio', e.target.value)}
                placeholder="A passionate food blogger sharing delicious recipes..."
                rows={4}
              />
            </div>
            
            <div className="space-y-2">
              <Label>Bio Size</Label>
              <Select
                value={(component.props.bioSize as string) || 'sm'}
                onValueChange={(val) => updateProp('bioSize', val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="xs">Extra Small</SelectItem>
                  <SelectItem value="sm">Small</SelectItem>
                  <SelectItem value="base">Base</SelectItem>
                  <SelectItem value="lg">Large</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <Label>Bio Color</Label>
              <Input
                type="color"
                value={(component.props.bioColor as string) || '#666666'}
                onChange={(e) => updateProp('bioColor', e.target.value)}
              />
            </div>
            
            <Separator />
            
            <div className="space-y-2">
              <Label>Author Image</Label>
              {component.props.image && (
                <div className="relative w-24 h-24 rounded-lg border bg-muted/30 flex items-center justify-center overflow-hidden mb-2">
                  <img 
                    src={component.props.image as string} 
                    alt="Author preview"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className="flex gap-2">
                <Input
                  value={(component.props.image as string) || ''}
                  onChange={(e) => updateProp('image', e.target.value)}
                  placeholder="https://... or upload"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => openMediaPicker('image')}
                >
                  <ImageIcon className="h-4 w-4" />
                </Button>
              </div>
              {component.props.image && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full text-destructive hover:text-destructive"
                  onClick={() => updateProp('image', '')}
                >
                  Remove Image
                </Button>
              )}
            </div>
            
            <div className="space-y-2">
              <Label>Image Size</Label>
              <Select
                value={(component.props.imageSize as string) || 'md'}
                onValueChange={(val) => updateProp('imageSize', val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sm">Small (64px)</SelectItem>
                  <SelectItem value="md">Medium (80px)</SelectItem>
                  <SelectItem value="lg">Large (112px)</SelectItem>
                  <SelectItem value="xl">Extra Large (144px)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <Label>Image Shape</Label>
              <Select
                value={(component.props.imageShape as string) || 'circle'}
                onValueChange={(val) => updateProp('imageShape', val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="circle">Circle</SelectItem>
                  <SelectItem value="rounded">Rounded</SelectItem>
                  <SelectItem value="square">Square</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <Separator />
            
            <div className="space-y-2">
              <Label>Alignment</Label>
              <Select
                value={(component.props.alignment as string) || 'left'}
                onValueChange={(val) => updateProp('alignment', val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="left">Left</SelectItem>
                  <SelectItem value="center">Center</SelectItem>
                  <SelectItem value="right">Right</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <Separator />
            
            <div className="space-y-2">
              <Label>Background Color</Label>
              <Input
                type="color"
                value={(component.props.backgroundColor as string) || '#f5f5f5'}
                onChange={(e) => updateProp('backgroundColor', e.target.value)}
              />
            </div>
            
            <div className="space-y-2">
              <Label>Padding</Label>
              <Select
                value={(component.props.padding as string) || 'md'}
                onValueChange={(val) => updateProp('padding', val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  <SelectItem value="sm">Small</SelectItem>
                  <SelectItem value="md">Medium</SelectItem>
                  <SelectItem value="lg">Large</SelectItem>
                  <SelectItem value="xl">Extra Large</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Show Border</Label>
                <Switch
                  checked={(component.props.showBorder as boolean) ?? false}
                  onCheckedChange={(checked) => updateProp('showBorder', checked)}
                />
              </div>
            </div>
            
            {(component.props.showBorder as boolean) && (
              <div className="space-y-2">
                <Label>Border Color</Label>
                <Input
                  type="color"
                  value={(component.props.borderColor as string) || '#e5e5e5'}
                  onChange={(e) => updateProp('borderColor', e.target.value)}
                />
              </div>
            )}
            
            <Separator />
            
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-base font-semibold">Social Links</Label>
                  <p className="text-xs text-muted-foreground mt-1">
                    Add social media profiles
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const socialLinks = (component.props.socialLinks as { platform: string; url: string }[]) || [];
                    updateProp('socialLinks', [...socialLinks, { platform: 'Twitter', url: 'https://twitter.com/' }]);
                  }}
                >
                  <Plus className="h-3 w-3 mr-1" /> Add Link
                </Button>
              </div>
              
              {authorSocialLinks.length > 0 ? (
                <ScrollArea className="h-[200px] pr-3">
                  <div className="space-y-3">
                    {authorSocialLinks.map((link, i) => (
                      <div key={i} className="p-3 border rounded-lg space-y-2 bg-muted/30">
                        <div className="flex items-center justify-between mb-2">
                          <Label className="text-xs font-semibold">Link {i + 1}</Label>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10"
                            onClick={() => {
                              const socialLinks = (component.props.socialLinks as { platform: string; url: string }[]) || [];
                              updateProp('socialLinks', socialLinks.filter((_, idx) => idx !== i));
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">Platform</Label>
                          <Select
                            value={link.platform}
                            onValueChange={(val) => {
                              const socialLinks = [...((component.props.socialLinks as { platform: string; url: string }[]) || [])];
                              socialLinks[i].platform = val;
                              updateProp('socialLinks', socialLinks);
                            }}
                          >
                            <SelectTrigger className="mt-1">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Twitter">Twitter</SelectItem>
                              <SelectItem value="Facebook">Facebook</SelectItem>
                              <SelectItem value="Instagram">Instagram</SelectItem>
                              <SelectItem value="LinkedIn">LinkedIn</SelectItem>
                              <SelectItem value="YouTube">YouTube</SelectItem>
                              <SelectItem value="Pinterest">Pinterest</SelectItem>
                              <SelectItem value="TikTok">TikTok</SelectItem>
                              <SelectItem value="Website">Website</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">URL</Label>
                          <Input
                            value={link.url}
                            onChange={(e) => {
                              const socialLinks = [...((component.props.socialLinks as { platform: string; url: string }[]) || [])];
                              socialLinks[i].url = e.target.value;
                              updateProp('socialLinks', socialLinks);
                            }}
                            placeholder="https://..."
                            className="mt-1"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              ) : (
                <div className="border-2 border-dashed rounded-lg p-6 text-center">
                  <p className="text-sm text-muted-foreground mb-3">
                    No social links added
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      updateProp('socialLinks', [
                        { platform: 'Twitter', url: 'https://twitter.com/' },
                        { platform: 'Instagram', url: 'https://instagram.com/' }
                      ]);
                    }}
                  >
                    <Plus className="h-3 w-3 mr-1" /> Add Default Links
                  </Button>
                </div>
              )}
            </div>
          </>
        );

      case 'spacer':
        return (
          <div className="space-y-2">
            <Label>Height: {(component.props.height as number) || 40}px</Label>
            <Slider
              value={[(component.props.height as number) || 40]}
              onValueChange={([val]) => updateProp('height', val)}
              min={10}
              max={200}
              step={10}
            />
          </div>
        );

      case 'divider':
        return (
          <>
            <div className="space-y-2">
              <Label>Style</Label>
              <Select
                value={(component.props.style as string) || 'solid'}
                onValueChange={(val) => updateProp('style', val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="solid">Solid</SelectItem>
                  <SelectItem value="dashed">Dashed</SelectItem>
                  <SelectItem value="dotted">Dotted</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Width</Label>
              <Select
                value={(component.props.width as string) || 'full'}
                onValueChange={(val) => updateProp('width', val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="full">Full Width</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="narrow">Narrow</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </>
        );

      case 'recipe-card':
        const recipe = (component.props.recipe as { id: string; title: string; excerpt: string; image: string; category: string; prepTime?: string; cookTime?: string; servings?: string; link: string }) || {
          id: '', title: '', excerpt: '', image: '', category: '', prepTime: '', cookTime: '', servings: '', link: '#'
        };
        return (
          <>
            <div className="space-y-2">
              <Label>Recipe Title</Label>
              <Input
                value={recipe.title}
                onChange={(e) => updateProp('recipe', { ...recipe, title: e.target.value })}
                placeholder="Recipe name"
              />
            </div>
            <div className="space-y-2">
              <Label>Excerpt</Label>
              <Textarea
                value={recipe.excerpt}
                onChange={(e) => updateProp('recipe', { ...recipe, excerpt: e.target.value })}
                placeholder="Short description"
                rows={2}
              />
            </div>
            <div className="space-y-2">
              <Label>Image</Label>
              <div className="flex gap-2">
                <Input
                  value={recipe.image}
                  onChange={(e) => updateProp('recipe', { ...recipe, image: e.target.value })}
                  placeholder="Image URL"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => openMediaPicker('recipe.image')}
                >
                  <ImageIcon className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Category</Label>
              <Input
                value={recipe.category}
                onChange={(e) => updateProp('recipe', { ...recipe, category: e.target.value })}
                placeholder="e.g., Desserts, Main Course"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-2">
                <Label className="text-xs">Prep Time</Label>
                <Input
                  value={recipe.prepTime || ''}
                  onChange={(e) => updateProp('recipe', { ...recipe, prepTime: e.target.value })}
                  placeholder="15 min"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Cook Time</Label>
                <Input
                  value={recipe.cookTime || ''}
                  onChange={(e) => updateProp('recipe', { ...recipe, cookTime: e.target.value })}
                  placeholder="30 min"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Servings</Label>
                <Input
                  value={recipe.servings || ''}
                  onChange={(e) => updateProp('recipe', { ...recipe, servings: e.target.value })}
                  placeholder="4"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Link</Label>
              <Input
                value={recipe.link}
                onChange={(e) => updateProp('recipe', { ...recipe, link: e.target.value })}
                placeholder="/recipes/recipe-name"
              />
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <Label>Show Category</Label>
              <Switch
                checked={(component.props.showCategory as boolean) ?? true}
                onCheckedChange={(val) => updateProp('showCategory', val)}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label>Show Excerpt</Label>
              <Switch
                checked={(component.props.showExcerpt as boolean) ?? true}
                onCheckedChange={(val) => updateProp('showExcerpt', val)}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label>Show Meta (Time/Servings)</Label>
              <Switch
                checked={(component.props.showMeta as boolean) ?? true}
                onCheckedChange={(val) => updateProp('showMeta', val)}
              />
            </div>
          </>
        );

      case 'recipe-grid':
      case 'popular-recipes':
        const recipes = (component.props.recipes as any[]) || [];
        return (
          <>
            {component.type === 'recipe-grid' && (
              <div className="space-y-2">
                <Label>Columns</Label>
                <Select
                  value={String((component.props.columns as number) || 3)}
                  onValueChange={(val) => updateProp('columns', parseInt(val))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="2">2 Columns</SelectItem>
                    <SelectItem value="3">3 Columns</SelectItem>
                    <SelectItem value="4">4 Columns</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
            {component.type === 'popular-recipes' && (
              <>
                <div className="space-y-2">
                  <Label>Title</Label>
                  <Input
                    value={(component.props.title as string) || 'Popular Recipes'}
                    onChange={(e) => updateProp('title', e.target.value)}
                    placeholder="Section title"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Max Items: {(component.props.maxItems as number) || 5}</Label>
                  <Slider
                    value={[(component.props.maxItems as number) || 5]}
                    onValueChange={([val]) => updateProp('maxItems', val)}
                    min={3}
                    max={10}
                    step={1}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label>Show Thumbnails</Label>
                  <Switch
                    checked={(component.props.showThumbnails as boolean) ?? true}
                    onCheckedChange={(val) => updateProp('showThumbnails', val)}
                  />
                </div>
              </>
            )}
            <Separator />
            <div className="flex items-center justify-between">
              <Label>Show Category</Label>
              <Switch
                checked={(component.props.showCategory as boolean) ?? true}
                onCheckedChange={(val) => updateProp('showCategory', val)}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label>Show Excerpt</Label>
              <Switch
                checked={(component.props.showExcerpt as boolean) ?? true}
                onCheckedChange={(val) => updateProp('showExcerpt', val)}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label>Show Meta</Label>
              <Switch
                checked={(component.props.showMeta as boolean) ?? true}
                onCheckedChange={(val) => updateProp('showMeta', val)}
              />
            </div>
            <Separator />
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Recipes</Label>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    updateProp('recipes', [...recipes, { 
                      id: `recipe-${Date.now()}`,
                      title: 'New Recipe', 
                      excerpt: '', 
                      image: '', 
                      category: '', 
                      link: '#'
                    }]);
                  }}
                >
                  <Plus className="h-3 w-3 mr-1" /> Add
                </Button>
              </div>
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {recipes.map((rec, i) => (
                  <div key={i} className="p-3 border rounded-lg space-y-2">
                    <div className="flex items-center justify-between mb-2">
                      <Label className="text-xs font-semibold">Recipe {i + 1}</Label>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-6 w-6"
                        onClick={() => {
                          updateProp('recipes', recipes.filter((_, idx) => idx !== i));
                        }}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                    <Input
                      value={rec.title}
                      onChange={(e) => {
                        const updated = [...recipes];
                        updated[i].title = e.target.value;
                        updateProp('recipes', updated);
                      }}
                      placeholder="Recipe title"
                    />
                    <Textarea
                      value={rec.excerpt}
                      onChange={(e) => {
                        const updated = [...recipes];
                        updated[i].excerpt = e.target.value;
                        updateProp('recipes', updated);
                      }}
                      placeholder="Excerpt"
                      rows={2}
                    />
                    <div className="flex gap-2">
                      <Input
                        value={rec.image}
                        onChange={(e) => {
                          const updated = [...recipes];
                          updated[i].image = e.target.value;
                          updateProp('recipes', updated);
                        }}
                        placeholder="Image URL"
                        className="flex-1"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => {
                          setMediaPickerTarget(`recipes.${i}.image`);
                          setShowMediaPicker(true);
                        }}
                      >
                        <ImageIcon className="h-4 w-4" />
                      </Button>
                    </div>
                    <Input
                      value={rec.category}
                      onChange={(e) => {
                        const updated = [...recipes];
                        updated[i].category = e.target.value;
                        updateProp('recipes', updated);
                      }}
                      placeholder="Category"
                    />
                    <Input
                      value={rec.link}
                      onChange={(e) => {
                        const updated = [...recipes];
                        updated[i].link = e.target.value;
                        updateProp('recipes', updated);
                      }}
                      placeholder="Link"
                    />
                  </div>
                ))}
              </div>
            </div>
          </>
        );

      case 'footer':
        return (
          <>
            <div className="space-y-2">
              <Label>Copyright Text</Label>
              <Input
                value={(component.props.copyrightText as string) || ''}
                onChange={(e) => updateProp('copyrightText', e.target.value)}
                placeholder="© 2026 Blog Name"
              />
            </div>
            <div className="flex items-center justify-between">
              <Label>Show Social Links</Label>
              <Switch
                checked={(component.props.showSocialLinks as boolean) ?? true}
                onCheckedChange={(val) => updateProp('showSocialLinks', val)}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label>Show Navigation</Label>
              <Switch
                checked={(component.props.showNavigation as boolean) ?? true}
                onCheckedChange={(val) => updateProp('showNavigation', val)}
              />
            </div>
          </>
        );

      case 'announcement-bar':
        return (
          <>
            <div className="space-y-2">
              <Label>Text</Label>
              <Input
                value={(component.props.text as string) || ''}
                onChange={(e) => updateProp('text', e.target.value)}
                placeholder="Announcement text"
              />
            </div>
            <div className="space-y-2">
              <Label>Link URL</Label>
              <Input
                value={(component.props.linkUrl as string) || ''}
                onChange={(e) => updateProp('linkUrl', e.target.value)}
                placeholder="https://..."
              />
            </div>
            <div className="space-y-2">
              <Label>Link Text</Label>
              <Input
                value={(component.props.linkText as string) || ''}
                onChange={(e) => updateProp('linkText', e.target.value)}
                placeholder="Learn more"
              />
            </div>
            <div className="space-y-2">
              <Label>Background Color</Label>
              <Input
                type="color"
                value={(component.props.backgroundColor as string) || '#000000'}
                onChange={(e) => updateProp('backgroundColor', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Text Color</Label>
              <Input
                type="color"
                value={(component.props.textColor as string) || '#ffffff'}
                onChange={(e) => updateProp('textColor', e.target.value)}
              />
            </div>
          </>
        );

      case 'category-tags':
        const categoryTags = (component.props.tags as any[]) || [];
        return (
          <>
            <div className="space-y-2">
              <Label>Alignment</Label>
              <Select
                value={(component.props.alignment as string) || 'center'}
                onValueChange={(val) => updateProp('alignment', val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="left">Left</SelectItem>
                  <SelectItem value="center">Center</SelectItem>
                  <SelectItem value="right">Right</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Style</Label>
              <Select
                value={(component.props.style as string) || 'pills'}
                onValueChange={(val) => updateProp('style', val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pills">Pills</SelectItem>
                  <SelectItem value="underline">Underline</SelectItem>
                  <SelectItem value="minimal">Minimal</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Tags</Label>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const newTags = [...categoryTags, { label: 'New Tag', link: '#' }];
                    updateProp('tags', newTags);
                  }}
                >
                  Add Tag
                </Button>
              </div>
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {categoryTags.map((tag, index) => (
                  <div key={index} className="p-3 border rounded-lg space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Tag {index + 1}</span>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          const newTags = categoryTags.filter((_, i) => i !== index);
                          updateProp('tags', newTags);
                        }}
                      >
                        Remove
                      </Button>
                    </div>
                    <Input
                      value={tag.label}
                      onChange={(e) => {
                        const newTags = [...categoryTags];
                        newTags[index].label = e.target.value;
                        updateProp('tags', newTags);
                      }}
                      placeholder="Tag label"
                    />
                    <Input
                      value={tag.link}
                      onChange={(e) => {
                        const newTags = [...categoryTags];
                        newTags[index].link = e.target.value;
                        updateProp('tags', newTags);
                      }}
                      placeholder="Link URL"
                    />
                  </div>
                ))}
              </div>
            </div>
          </>
        );

      case 'recipe-list':
        const recipeListRecipes = (component.props.recipes as any[]) || [];
        return (
          <>
            <div className="space-y-2">
              <Label>Layout</Label>
              <Select
                value={(component.props.layout as string) || 'list'}
                onValueChange={(val) => updateProp('layout', val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="list">List</SelectItem>
                  <SelectItem value="grid">Grid</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Image Position</Label>
              <Select
                value={(component.props.imagePosition as string) || 'left'}
                onValueChange={(val) => updateProp('imagePosition', val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="left">Left</SelectItem>
                  <SelectItem value="top">Top</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Posts Per Page</Label>
              <Input
                type="number"
                min="1"
                max="20"
                value={(component.props.postsPerPage as number) || 10}
                onChange={(e) => updateProp('postsPerPage', parseInt(e.target.value))}
              />
            </div>
            <div className="flex items-center justify-between py-2">
              <Label>Show Images</Label>
              <Switch
                checked={(component.props.showImage as boolean) !== false}
                onCheckedChange={(checked) => updateProp('showImage', checked)}
              />
            </div>
            <div className="flex items-center justify-between py-2">
              <Label>Show Excerpt</Label>
              <Switch
                checked={(component.props.showExcerpt as boolean) !== false}
                onCheckedChange={(checked) => updateProp('showExcerpt', checked)}
              />
            </div>
            <div className="flex items-center justify-between py-2">
              <Label>Show Category</Label>
              <Switch
                checked={(component.props.showCategory as boolean) !== false}
                onCheckedChange={(checked) => updateProp('showCategory', checked)}
              />
            </div>

            <Separator className="my-4" />

            {/* Recipe Items Management */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-base font-semibold">Recipes</Label>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const newRecipes = [
                      ...recipeListRecipes,
                      {
                        title: 'New Recipe',
                        excerpt: 'Add a description for this recipe...',
                        image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400',
                        category: 'Uncategorized',
                        date: new Date().toISOString().split('T')[0],
                      },
                    ];
                    updateProp('recipes', newRecipes);
                  }}
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Add Recipe
                </Button>
              </div>
              
              {recipeListRecipes.length === 0 ? (
                <div className="p-4 border-2 border-dashed rounded-lg text-center text-sm text-muted-foreground">
                  No recipes added yet. Click "Add Recipe" to get started.
                </div>
              ) : (
                <ScrollArea className="h-[400px] pr-4">
                  <div className="space-y-4">
                    {recipeListRecipes.map((recipe: any, index: number) => (
                      <div key={index} className="p-4 border rounded-lg space-y-3 bg-muted/30">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold">Recipe {index + 1}</span>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 text-destructive hover:text-destructive"
                            onClick={() => {
                              const newRecipes = recipeListRecipes.filter((_, i) => i !== index);
                              updateProp('recipes', newRecipes);
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>

                        <div className="space-y-2">
                          <Label className="text-xs">Title</Label>
                          <Input
                            value={recipe.title}
                            onChange={(e) => {
                              const newRecipes = [...recipeListRecipes];
                              newRecipes[index].title = e.target.value;
                              updateProp('recipes', newRecipes);
                            }}
                            placeholder="Recipe title"
                          />
                        </div>

                        <div className="space-y-2">
                          <Label className="text-xs">Excerpt</Label>
                          <Textarea
                            value={recipe.excerpt}
                            onChange={(e) => {
                              const newRecipes = [...recipeListRecipes];
                              newRecipes[index].excerpt = e.target.value;
                              updateProp('recipes', newRecipes);
                            }}
                            placeholder="Brief description..."
                            rows={2}
                          />
                        </div>

                        <div className="space-y-2">
                          <Label className="text-xs">Category</Label>
                          <Input
                            value={recipe.category}
                            onChange={(e) => {
                              const newRecipes = [...recipeListRecipes];
                              newRecipes[index].category = e.target.value;
                              updateProp('recipes', newRecipes);
                            }}
                            placeholder="e.g., Main Dishes"
                          />
                        </div>

                        <div className="space-y-2">
                          <Label className="text-xs">Date</Label>
                          <Input
                            type="date"
                            value={recipe.date}
                            onChange={(e) => {
                              const newRecipes = [...recipeListRecipes];
                              newRecipes[index].date = e.target.value;
                              updateProp('recipes', newRecipes);
                            }}
                          />
                        </div>

                        <div className="space-y-2">
                          <Label className="text-xs">Image</Label>
                          {recipe.image && (
                            <div className="relative w-full h-32 rounded-lg overflow-hidden border">
                              <img
                                src={recipe.image}
                                alt={recipe.title}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          )}
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="w-full"
                            onClick={() => {
                              setMediaPickerTarget(`recipes.${index}.image`);
                              setShowMediaPicker(true);
                            }}
                          >
                            <ImageIcon className="h-4 w-4 mr-2" />
                            {recipe.image ? 'Change Image' : 'Select Image'}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </div>
          </>
        );

      case 'pagination':
        return (
          <>
            <div className="space-y-2">
              <Label>Style</Label>
              <Select
                value={(component.props.style as string) || 'numbers'}
                onValueChange={(val) => updateProp('style', val)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="numbers">Page Numbers</SelectItem>
                  <SelectItem value="simple">Simple Prev/Next</SelectItem>
                  <SelectItem value="load-more">Load More Button</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Current Page</Label>
              <Input
                type="number"
                min="1"
                value={(component.props.currentPage as number) || 1}
                onChange={(e) => updateProp('currentPage', parseInt(e.target.value))}
              />
            </div>
            <div className="space-y-2">
              <Label>Total Pages</Label>
              <Input
                type="number"
                min="1"
                value={(component.props.totalPages as number) || 10}
                onChange={(e) => updateProp('totalPages', parseInt(e.target.value))}
              />
            </div>
            <div className="space-y-2">
              <Label>Max Visible Pages</Label>
              <Input
                type="number"
                min="3"
                max="10"
                value={(component.props.maxVisiblePages as number) || 5}
                onChange={(e) => updateProp('maxVisiblePages', parseInt(e.target.value))}
              />
            </div>
            <div className="flex items-center justify-between py-2">
              <Label>Show Page Numbers</Label>
              <Switch
                checked={(component.props.showPageNumbers as boolean) !== false}
                onCheckedChange={(checked) => updateProp('showPageNumbers', checked)}
              />
            </div>
          </>
        );

      case 'two-column-layout':
        return (
          <>
            <div className="space-y-2">
              <Label>Left Column Width (%)</Label>
              <Input
                type="number"
                min="30"
                max="80"
                value={(component.props.leftWidth as number) || 70}
                onChange={(e) => updateProp('leftWidth', parseInt(e.target.value))}
              />
            </div>
            <div className="space-y-2">
              <Label>Right Column Width (%)</Label>
              <Input
                type="number"
                min="20"
                max="70"
                value={(component.props.rightWidth as number) || 30}
                onChange={(e) => updateProp('rightWidth', parseInt(e.target.value))}
              />
            </div>
            <div className="space-y-2">
              <Label>Gap (px)</Label>
              <Input
                type="number"
                min="0"
                max="100"
                value={(component.props.gap as number) || 40}
                onChange={(e) => updateProp('gap', parseInt(e.target.value))}
              />
            </div>
            <div className="p-3 bg-muted rounded-lg text-sm text-muted-foreground">
              <p className="font-medium mb-1">Note:</p>
              <p>This layout creates two columns. You can nest other components inside each column for complex layouts.</p>
            </div>
          </>
        );

      default:
        return (
          <p className="text-sm text-muted-foreground">
            No properties available for this component.
          </p>
        );
    }
  };

  const getComponentTitle = (type: ComponentType): string => {
    const titles: Record<ComponentType, string> = {
      'header': 'Header',
      'hero': 'Hero Section',
      'navigation': 'Navigation',
      'text-block': 'Text Block',
      'image-block': 'Image',
      'image-gallery': 'Image Gallery',
      'category-cards': 'Category Cards',
      'blog-list': 'Blog Posts',
      'recipe-card': 'Recipe Card',
      'recipe-grid': 'Recipe Grid',
      'popular-recipes': 'Popular Recipes',
      'sidebar': 'Sidebar',
      'newsletter': 'Newsletter',
      'footer': 'Footer',
      'spacer': 'Spacer',
      'divider': 'Divider',
      'author-bio': 'Author Bio',
      'search-bar': 'Search Bar',
      'social-links': 'Social Links',
      'comments-section': 'Comments Section',
      'announcement-bar': 'Announcement Bar',
      'category-tags': 'Category Tags',
      'recipe-list': 'Recipe List',
      'pagination': 'Pagination',
      'two-column-layout': 'Two Column Layout',
    };
    return titles[type] || type;
  };

  return (
    <div className="h-full flex flex-col">
      <div className="p-4 border-b border-border flex items-center justify-between">
        <h3 className="font-semibold text-foreground">
          {getComponentTitle(component.type)}
        </h3>
        <Button
          size="sm"
          variant="destructive"
          onClick={() => onDelete(component.id)}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
      <ScrollArea className="flex-1">
        <div className="p-4 space-y-4">
          {renderProperties()}
        </div>
      </ScrollArea>

      {/* Media Picker Dialog */}
      <MediaPicker
        open={showMediaPicker}
        onClose={() => setShowMediaPicker(false)}
        type="image"
        onSelect={(media) => {
          // Handle nested properties like images.0.src, categories.0.image, recipe.image, recipes.0.image
          if (mediaPickerTarget.includes('.')) {
            const parts = mediaPickerTarget.split('.');
            const firstPart = parts[0];
            
            if (firstPart === 'recipe') {
              // Single recipe object
              const recipe = component.props.recipe as any || {};
              updateProp('recipe', { ...recipe, image: media.url });
            } else if (firstPart === 'images' || firstPart === 'categories' || firstPart === 'recipes') {
              // Array properties
              const index = parseInt(parts[1]);
              const field = parts[2];
              
              if (firstPart === 'images') {
                const galleryImages = (component.props.images as { src: string; alt: string; category: string }[]) || [];
                const updated = [...galleryImages];
                updated[index].src = media.url;
                updated[index].alt = media.alt || media.name;
                updateProp('images', updated);
              } else if (firstPart === 'categories') {
                const categories = (component.props.categories as { name: string; image: string; link: string; description?: string }[]) || [];
                const updated = [...categories];
                updated[index].image = media.url;
                updateProp('categories', updated);
              } else if (firstPart === 'recipes') {
                const recipes = (component.props.recipes as any[]) || [];
                const updated = [...recipes];
                updated[index].image = media.url;
                updateProp('recipes', updated);
              }
            }
          } else {
            updateProp(mediaPickerTarget, media.url);
          }
          setShowMediaPicker(false);
        }}
      />
    </div>
  );
};
