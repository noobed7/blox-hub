import { useState, useEffect } from "react";
import { BlogComponent, Template } from "./types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { templateStore, SavedTemplate } from "@/lib/templateStore";
import { toast } from "sonner";

const templates: Template[] = [
  {
    id: 'blank',
    name: 'Blank Canvas',
    description: 'Start from scratch',
    thumbnail: '',
    components: [],
  },
  {
    id: 'food-blog',
    name: 'Food Blog',
    description: 'Perfect for recipes and cooking content',
    thumbnail: '',
    components: [
      { id: '1', type: 'header', props: { title: 'My Food Blog', showSearch: true }, order: 0 },
      { id: '2', type: 'hero', props: { title: 'Delicious Recipes for Every Day', subtitle: 'Discover healthy and tasty dishes', showSearch: true }, order: 1 },
      { id: '3', type: 'navigation', props: { items: [{ label: 'Breakfast', link: '#' }, { label: 'Lunch', link: '#' }, { label: 'Dinner', link: '#' }, { label: 'Desserts', link: '#' }], alignment: 'center' }, order: 2 },
      { id: '4', type: 'image-gallery', props: { columns: 4, showOverlay: true }, order: 3 },
      { id: '5', type: 'blog-list', props: { layout: 'list', showImage: true, showExcerpt: true, showCategory: true }, order: 4 },
      { id: '6', type: 'newsletter', props: { title: 'Get Recipes in Your Inbox', subtitle: 'Subscribe for weekly updates', buttonText: 'Subscribe' }, order: 5 },
      { id: '7', type: 'footer', props: { showSocialLinks: true, copyrightText: '© 2026 My Food Blog' }, order: 6 },
    ],
  },
  {
    id: 'minimal-blog',
    name: 'Minimal Blog',
    description: 'Clean and simple design',
    thumbnail: '',
    components: [
      { id: '1', type: 'header', props: { title: 'Minimal Blog', showSearch: true }, order: 0 },
      { id: '2', type: 'spacer', props: { height: 60 }, order: 1 },
      { id: '3', type: 'blog-list', props: { layout: 'list', showImage: true, showExcerpt: true, showCategory: false }, order: 2 },
      { id: '4', type: 'divider', props: { style: 'solid', width: 'narrow' }, order: 3 },
      { id: '5', type: 'footer', props: { showSocialLinks: true, copyrightText: '© 2026' }, order: 4 },
    ],
  },
  {
    id: 'magazine',
    name: 'Magazine Style',
    description: 'Bold layouts with featured content',
    thumbnail: '',
    components: [
      { id: '1', type: 'header', props: { title: 'The Magazine', showSearch: true }, order: 0 },
      { id: '2', type: 'navigation', props: { items: [{ label: 'News', link: '#' }, { label: 'Culture', link: '#' }, { label: 'Tech', link: '#' }, { label: 'Style', link: '#' }], alignment: 'center' }, order: 1 },
      { id: '3', type: 'hero', props: { title: 'Featured Story', subtitle: 'The biggest stories of the week' }, order: 2 },
      { id: '4', type: 'category-cards', props: { columns: 4 }, order: 3 },
      { id: '5', type: 'blog-list', props: { layout: 'grid', showImage: true, showExcerpt: true, showCategory: true }, order: 4 },
      { id: '6', type: 'newsletter', props: { title: 'Stay Informed', buttonText: 'Join Now' }, order: 5 },
      { id: '7', type: 'footer', props: { showSocialLinks: true, showNavigation: true }, order: 6 },
    ],
  },
  {
    id: 'personal',
    name: 'Personal Blog',
    description: 'Perfect for personal stories and journals',
    thumbnail: '',
    components: [
      { id: '1', type: 'header', props: { title: 'My Journal', showSearch: false }, order: 0 },
      { 
        id: '2', 
        type: 'author-bio', 
        props: { 
          name: 'Your Name', 
          bio: 'Welcome to my personal blog where I share my thoughts and experiences.',
          image: '',
          layout: 'responsive',
          imageSize: 'md',
          imageShape: 'circle',
          alignment: 'left',
          backgroundColor: '#f5f5f5',
          nameSize: 'lg',
          nameColor: '#000000',
          bioSize: 'sm',
          bioColor: '#666666',
          padding: 'md',
          showBorder: false,
          borderColor: '#e5e5e5',
          socialLinks: []
        }, 
        order: 1 
      },
      { id: '3', type: 'spacer', props: { height: 40 }, order: 2 },
      { id: '4', type: 'blog-list', props: { layout: 'list', showImage: true, showExcerpt: true, showCategory: false }, order: 3 },
      { id: '5', type: 'social-links', props: { style: 'icons' }, order: 4 },
      { id: '6', type: 'footer', props: { copyrightText: '© 2026 My Journal' }, order: 5 },
    ],
  },
  {
    id: 'healthy-with-deni',
    name: 'Healthy with Deni Home',
    description: 'Recipe blog inspired by healthywithdeni.com - Modern, clean, and focused on food content',
    thumbnail: '',
    components: [
      // Announcement Bar
      { 
        id: '1', 
        type: 'announcement-bar', 
        props: { 
          text: 'My recipes, your inbox 🍲', 
          linkText: 'Sign up', 
          linkUrl: '#newsletter',
          backgroundColor: '#94dad1',
          textColor: '#000000',
          showIcon: true
        }, 
        order: 0 
      },
      // Header with centered logo
      { 
        id: '2', 
        type: 'header', 
        props: { 
          logo: '',
          title: 'Healthy with Deni', 
          showSearch: true,
          showMenu: true,
          sticky: true,
          backgroundColor: '#ffffff',
          navItems: [
            { label: 'Рецепти', link: '/recipes' },
            { label: 'За мен', link: '/about' },
            { label: 'Контакти', link: '/contact' }
          ]
        }, 
        order: 1 
      },
      // Navigation
      { 
        id: '3', 
        type: 'navigation', 
        props: { 
          items: [
            { label: 'Рецепти', link: '/recipes' }, 
            { label: 'За мен', link: '/about' }, 
            { label: 'Контакти', link: '/contact' }
          ], 
          style: 'horizontal',
          alignment: 'left'
        }, 
        order: 2 
      },
      // Hero Section with tagline and search
      { 
        id: '4', 
        type: 'hero', 
        props: { 
          title: 'Безглутенова и нисковъглехидратна кухня за всеки ден', 
          subtitle: '',
          backgroundImage: '',
          showSearch: true,
          alignment: 'center',
          overlayOpacity: 0.3
        }, 
        order: 3 
      },
      // Category Cards Grid (4 columns)
      { 
        id: '5', 
        type: 'category-cards', 
        props: { 
          columns: 4,
          showImage: true,
          showDescription: false,
          cards: [
            { title: 'Здравословно', image: '', link: '/category/healthy' },
            { title: 'Бързо и лесно', image: '', link: '/category/quick' },
            { title: 'За деца', image: '', link: '/category/kids' },
            { title: 'От нулата', image: '', link: '/category/from-scratch' }
          ]
        }, 
        order: 4 
      },
      // Category Tags (horizontal scrollable)
      { 
        id: '6', 
        type: 'category-tags', 
        props: { 
          tags: [
            { label: 'Закуски', link: '/category/breakfast' },
            { label: 'Основни', link: '/category/main' },
            { label: 'От кухненският шкаф', link: '/category/pantry' },
            { label: 'Безглутенови', link: '/category/gluten-free' },
            { label: 'Салати', link: '/category/salads' },
            { label: 'Десерти', link: '/category/desserts' },
            { label: 'Супи', link: '/category/soups' },
            { label: 'На път', link: '/category/on-the-go' },
            { label: 'Мамини неволи', link: '/category/mom-troubles' },
            { label: 'Напитки', link: '/category/drinks' }
          ],
          style: 'minimal',
          alignment: 'center',
          spacing: 'normal'
        }, 
        order: 5 
      },
      // Spacer
      { id: '7', type: 'spacer', props: { height: 60 }, order: 6 },
      // Two Column Layout (Main Content 70% + Sidebar 30%)
      { 
        id: '8', 
        type: 'two-column-layout', 
        props: { 
          leftWidth: 70,
          rightWidth: 30,
          gap: 40,
          reverseOnMobile: false,
          leftContent: [
            // Recipe List in main column
            { 
              id: '8a', 
              type: 'recipe-list', 
              props: {
                layout: 'list',
                showImage: true,
                showExcerpt: true,
                showCategory: true,
                showDate: false,
                imagePosition: 'left',
                excerptLength: 150,
                itemsPerPage: 10,
                recipes: [
                  {
                    id: '1',
                    title: 'Печен праз',
                    excerpt: 'Как обичате да консумирате праз? Една от любимите ми рецепти от детството е за ситно нарязан праз, доматен сок и голямо количество сирене 🙂',
                    image: '',
                    category: 'Гарнитури',
                    date: '2026-01-18',
                    link: '/recipe/baked-leeks'
                  },
                  {
                    id: '2',
                    title: 'Салата Коледен венец',
                    excerpt: 'Тази салата може да бъде център на празничната ви трапеза, а отнема само 5 минути за приготвяне!',
                    image: '',
                    category: 'Салати',
                    date: '2026-01-17',
                    link: '/recipe/christmas-wreath-salad'
                  }
                ]
              }, 
              order: 0 
            },
            // Pagination
            { 
              id: '8b', 
              type: 'pagination', 
              props: {
                currentPage: 1,
                totalPages: 38,
                style: 'numbers',
                showPageNumbers: true,
                maxVisiblePages: 5
              }, 
              order: 1 
            }
          ],
          rightContent: [
            // Popular Recipes Sidebar
            { 
              id: '8c', 
              type: 'popular-recipes', 
              props: {
                title: 'Popular Recipes',
                maxItems: 10,
                showThumbnails: false,
                recipes: [
                  { id: '1', title: 'Печен праз', thumbnail: '' },
                  { id: '2', title: 'Салата Коледен венец', thumbnail: '' },
                  { id: '3', title: 'Сечуанско пиле', thumbnail: '' },
                  { id: '4', title: 'Буябес', thumbnail: '' },
                  { id: '5', title: 'Аспержи със сос Грибиш', thumbnail: '' }
                ]
              }, 
              order: 0 
            },
            // Spacer
            { id: '8d', type: 'spacer', props: { height: 50 }, order: 1 },
            // Author Bio
            { 
              id: '8e', 
              type: 'author-bio', 
              props: { 
                name: 'За мен',
                bio: 'Ежедневието на една майка с Хашимото и Инсулинова резистентност. Безглутеново и нисковъглехидратно хранене',
                image: '',
                showSocialLinks: false,
                layout: 'responsive',
                imageSize: 'lg',
                imageShape: 'circle',
                alignment: 'left',
                backgroundColor: '#f5f5f5',
                nameSize: 'xl',
                nameColor: '#000000',
                bioSize: 'sm',
                bioColor: '#666666',
                padding: 'md',
                showBorder: false,
                borderColor: '#e5e5e5',
                socialLinks: []
              }, 
              order: 2 
            }
          ]
        }, 
        order: 7 
      },
      // Newsletter Signup Section (full width)
      { 
        id: '9', 
        type: 'newsletter', 
        props: { 
          title: 'Sign up for email updates and enjoy a multitude of cooking tips!', 
          subtitle: '',
          buttonText: 'Sign Up',
          showImage: true,
          image: '',
          layout: 'side-by-side',
          backgroundColor: '#1a1a1a',
          textColor: '#ffffff'
        }, 
        order: 8 
      },
      // Footer
      { 
        id: '10', 
        type: 'footer', 
        props: { 
          showSocialLinks: true,
          showNavigation: true,
          copyrightText: 'Designed with BlogForge',
          socialLinks: [
            { platform: 'facebook', url: 'https://facebook.com/healthywithdeni' },
            { platform: 'instagram', url: 'https://www.instagram.com/healthy_with_deni/' }
          ],
          navigationItems: [
            { label: 'Рецепти', link: '/recipes' },
            { label: 'За мен', link: '/about' },
            { label: 'Контакти', link: '/contact' }
          ]
        }, 
        order: 9 
      },
    ],
  },
];

interface TemplateSelectorProps {
  onSelect: (components: BlogComponent[], templateId?: string) => void;
  onClose: () => void;
}

export const TemplateSelector = ({ onSelect, onClose }: TemplateSelectorProps) => {
  const [savedTemplates, setSavedTemplates] = useState<SavedTemplate[]>([]);

  useEffect(() => {
    const loadTemplates = () => {
      setSavedTemplates(templateStore.getAll());
    };

    loadTemplates();
    const unsubscribe = templateStore.subscribe(loadTemplates);
    return () => {
      unsubscribe();
    };
  }, []);

  const handleSelect = (template: Template) => {
    // Generate new IDs for components
    const newComponents = template.components.map((c, index) => ({
      ...c,
      id: `${c.type}-${Date.now()}-${index}`,
    }));
    onSelect(newComponents);
    onClose();
  };

  const handleSelectSaved = (template: SavedTemplate) => {
    // Generate new IDs for components
    const newComponents = template.components.map((c, index) => ({
      ...c,
      id: `${c.type}-${Date.now()}-${index}`,
    }));
    onSelect(newComponents, template.id);
    onClose();
  };

  const handleDelete = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (confirm("Are you sure you want to delete this template?")) {
      templateStore.delete(id);
      toast.success("Template deleted");
    }
  };

  return (
    <Tabs defaultValue="starter" className="w-full">
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger value="starter">Starter Templates</TabsTrigger>
        <TabsTrigger value="saved">
          My Templates {savedTemplates.length > 0 && `(${savedTemplates.length})`}
        </TabsTrigger>
      </TabsList>

      <TabsContent value="starter" className="mt-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((template) => (
            <Card 
              key={template.id}
              className={cn(
                "cursor-pointer hover:border-primary transition-colors",
                template.id === 'blank' && "border-dashed"
              )}
              onClick={() => handleSelect(template)}
            >
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">{template.name}</CardTitle>
                <CardDescription>{template.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-32 bg-muted rounded-lg flex items-center justify-center">
                  {template.id === 'blank' ? (
                    <span className="text-muted-foreground text-sm">Empty</span>
                  ) : (
                    <div className="w-full h-full p-2 space-y-1">
                      {template.components.slice(0, 4).map((c, i) => (
                        <div 
                          key={i}
                          className="h-5 bg-muted-foreground/20 rounded"
                          style={{ width: `${60 + Math.random() * 40}%` }}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </TabsContent>

      <TabsContent value="saved" className="mt-4">
        {savedTemplates.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">No saved templates yet</p>
            <p className="text-sm text-muted-foreground mt-2">
              Create a template by building a page and clicking "Save"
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
                  className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity z-10 h-8 w-8 text-destructive hover:text-destructive"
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
                          style={{ width: `${60 + Math.random() * 40}%` }}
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
