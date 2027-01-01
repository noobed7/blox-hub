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

// ---------------------------------------------------------------------------
// Shared building blocks reused across the Healthy with Deni page templates so
// header / announcement / footer stay identical (a 1:1 match with the site).
// ---------------------------------------------------------------------------

const HWD_NAV = [
  { label: "Рецепти", link: "/recipes" },
  { label: "За мен", link: "/about" },
  { label: "Контакти", link: "/contact" },
];

const announcementBar = (order: number, id: string): BlogComponent => ({
  id,
  type: "announcement-bar",
  order,
  props: {
    text: "My recipes, your inbox 🍲",
    linkText: "Sign up",
    linkUrl: "#newsletter",
    backgroundColor: "#94dad1",
    textColor: "#0f172a",
    showIcon: false,
  },
});

const siteHeader = (order: number, id: string): BlogComponent => ({
  id,
  type: "header",
  order,
  props: {
    title: "Healthy with Deni",
    logo: "",
    titleSize: "2xl",
    titleFont: "heading",
    titleColor: "#111111",
    titleAlign: "center",
    showMenu: true,
    showSearch: true,
    sticky: true,
    backgroundColor: "#ffffff",
    leftWidth: 20,
    centerWidth: 60,
    rightWidth: 20,
    navItems: HWD_NAV,
  },
});

const newsletterBlock = (order: number, id: string): BlogComponent => ({
  id,
  type: "newsletter",
  order,
  props: {
    title: "Sign up for email updates and enjoy a multitude of cooking tips!",
    subtitle: "",
    buttonText: "Sign Up",
    placeholder: "Email",
    backgroundColor: "#1a1a1a",
    showImage: false,
    image: "",
  },
});

const siteFooter = (order: number, id: string): BlogComponent => ({
  id,
  type: "footer",
  order,
  props: {
    copyrightText: "Designed with BlogForge",
    backgroundColor: "",
    showSocialLinks: true,
    socialLinks: [
      { platform: "Facebook", url: "https://facebook.com/healthywithdeni" },
      { platform: "Instagram", url: "https://www.instagram.com/healthy_with_deni/" },
    ],
    showNavigation: true,
    navItems: HWD_NAV,
  },
});

const authorBioSidebar = (order: number, id: string): BlogComponent => ({
  id,
  type: "author-bio",
  order,
  props: {
    name: "За мен",
    bio: "Ежедневието на една майка с Хашимото и Инсулинова резистентност. Безглутеново и нисковъглехидратно хранене.",
    image: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=300",
    layout: "vertical",
    imageSize: "xl",
    imageShape: "circle",
    alignment: "center",
    backgroundColor: "",
    nameSize: "xl",
    nameColor: "#111111",
    bioSize: "sm",
    bioColor: "#666666",
    padding: "md",
    showBorder: false,
    borderColor: "#e5e5e5",
    socialLinks: [
      { platform: "Instagram", url: "https://www.instagram.com/healthy_with_deni/" },
      { platform: "Facebook", url: "https://facebook.com/healthywithdeni" },
    ],
  },
});

const HOME_RECIPES = [
  {
    title: "Печен праз",
    excerpt:
      "Как обичате да консумирате праз? Една от любимите ми рецепти от детството е за ситно нарязан праз, доматен сок и голямо количество сирене 🙂",
    image: "https://images.unsplash.com/photo-1580476262798-bddd9f4b7369?w=600",
    category: "Гарнитури",
    date: "18 януари 2026",
  },
  {
    title: "Салата Коледен венец",
    excerpt:
      "Тази салата може да бъде център на празничната ви трапеза, а отнема само 5 минути за приготвяне!",
    image: "https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?w=600",
    category: "Салати",
    date: "17 януари 2026",
  },
  {
    title: "Сечуанско пиле",
    excerpt: "Най-лесното пиле на света с най-вкусният сос!",
    image: "https://images.unsplash.com/photo-1603133872878-684f208fb84b?w=600",
    category: "Безглутенови, Основни",
    date: "12 януари 2026",
  },
  {
    title: "Буябес",
    excerpt:
      "Лесен прочит на френската класика – Буябес. Това е гъста, рибна супа с лек провансалски полъх!",
    image: "https://images.unsplash.com/photo-1547592166-23ac45744acd?w=600",
    category: "Основни, Супи",
    date: "8 януари 2026",
  },
  {
    title: "Аспержи със сос Грибиш",
    excerpt:
      "Пролетно предястие с крехки аспержи и класически френски сос Грибиш – просто и елегантно.",
    image: "https://images.unsplash.com/photo-1515589666096-9c1d4b6c1e40?w=600",
    category: "Безглутенови, Основни",
    date: "4 януари 2026",
  },
];

const POPULAR_RECIPES = [
  { title: "Печен праз", image: "https://images.unsplash.com/photo-1580476262798-bddd9f4b7369?w=120", link: "#" },
  { title: "Салата Коледен венец", image: "https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?w=120", link: "#" },
  { title: "Сечуанско пиле", image: "https://images.unsplash.com/photo-1603133872878-684f208fb84b?w=120", link: "#" },
  { title: "Буябес", image: "https://images.unsplash.com/photo-1547592166-23ac45744acd?w=120", link: "#" },
  { title: "Аспержи със сос Грибиш", image: "https://images.unsplash.com/photo-1515589666096-9c1d4b6c1e40?w=120", link: "#" },
  { title: 'Нудъли с телешко и зеленчуци "Ло мейн"', image: "https://images.unsplash.com/photo-1585032226651-759b368d7246?w=120", link: "#" },
  { title: "Кето крем Брюле", image: "https://images.unsplash.com/photo-1470324161839-ce2bb6fa6bc3?w=120", link: "#" },
  { title: "Корейска туршия от ряпа", image: "https://images.unsplash.com/photo-1590301157890-4810ed352733?w=120", link: "#" },
  { title: "Супа Том кха", image: "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=120", link: "#" },
  { title: "Долма соган или Пълнен лук", image: "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=120", link: "#" },
];

const HWD_CATEGORY_TAGS = [
  { label: "Закуски", link: "/category/breakfast" },
  { label: "Основни", link: "/category/main" },
  { label: "От кухненският шкаф", link: "/category/pantry" },
  { label: "Безглутенови", link: "/category/gluten-free" },
  { label: "Салати", link: "/category/salads" },
  { label: "Десерти", link: "/category/desserts" },
  { label: "Супи", link: "/category/soups" },
  { label: "На път", link: "/category/on-the-go" },
  { label: "Мамини неволи", link: "/category/mom-troubles" },
  { label: "Напитки", link: "/category/drinks" },
];

const templates: Template[] = [
  {
    id: "blank",
    name: "Blank Canvas",
    description: "Start from scratch",
    thumbnail: "",
    components: [],
  },
  // -------------------------------------------------------------------------
  // Healthy with Deni – Home (recipe archive landing page)
  // -------------------------------------------------------------------------
  {
    id: "hwd-home",
    name: "HWD · Home",
    description: "healthywithdeni.com homepage: hero, categories, recipe feed + sidebar",
    thumbnail: "",
    components: [
      announcementBar(0, "hwd-home-ann"),
      siteHeader(1, "hwd-home-header"),
      {
        id: "hwd-home-hero",
        type: "hero",
        order: 2,
        props: {
          title: "Безглутенова и нисковъглехидратна кухня за всеки ден",
          subtitle: "",
          backgroundImage: "https://images.unsplash.com/photo-1490645935967-10de6ba17061?w=1600",
          overlayOpacity: 0.55,
          alignment: "center",
          showSearch: true,
        },
      },
      {
        id: "hwd-home-cats",
        type: "category-cards",
        order: 3,
        props: {
          columns: 4,
          categories: [
            { name: "Здравословно", image: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=500", link: "/category/healthy", description: "" },
            { name: "Бързо и лесно", image: "https://images.unsplash.com/photo-1476718406336-bb5a9690ee2a?w=500", link: "/category/quick", description: "" },
            { name: "За деца", image: "https://images.unsplash.com/photo-1503919545889-aef636e10ad4?w=500", link: "/category/kids", description: "" },
            { name: "От нулата", image: "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=500", link: "/category/from-scratch", description: "" },
          ],
        },
      },
      {
        id: "hwd-home-tags",
        type: "category-tags",
        order: 4,
        props: { tags: HWD_CATEGORY_TAGS, style: "minimal", alignment: "center", spacing: "normal" },
      },
      { id: "hwd-home-spacer", type: "spacer", order: 5, props: { height: 40 } },
      {
        id: "hwd-home-cols",
        type: "two-column-layout",
        order: 6,
        props: {
          leftWidth: 68,
          rightWidth: 32,
          gap: 48,
          reverseOnMobile: false,
          leftContent: [
            {
              id: "hwd-home-recipes",
              type: "recipe-list",
              order: 0,
              props: {
                layout: "list",
                showImage: true,
                showExcerpt: true,
                showCategory: true,
                showDate: false,
                imagePosition: "left",
                recipes: HOME_RECIPES,
              },
            },
            {
              id: "hwd-home-pagination",
              type: "pagination",
              order: 1,
              props: { currentPage: 1, totalPages: 38, style: "numbers", showPageNumbers: true, maxVisiblePages: 5 },
            },
          ],
          rightContent: [
            {
              id: "hwd-home-popular",
              type: "popular-recipes",
              order: 0,
              props: { title: "Popular Recipes", maxItems: 10, showThumbnails: true, recipes: POPULAR_RECIPES },
            },
            { id: "hwd-home-sidebar-spacer", type: "spacer", order: 1, props: { height: 40 } },
            authorBioSidebar(2, "hwd-home-bio"),
          ],
        },
      },
      { id: "hwd-home-newsletter", ...newsletterBlock(7, "hwd-home-newsletter") },
      siteFooter(8, "hwd-home-footer"),
    ],
  },
  // -------------------------------------------------------------------------
  // Healthy with Deni – Single recipe (Долма соган или Пълнен лук)
  // -------------------------------------------------------------------------
  {
    id: "hwd-recipe",
    name: "HWD · Single Recipe",
    description: "Single recipe post: byline, hero image, ingredients & method",
    thumbnail: "",
    components: [
      announcementBar(0, "hwd-recipe-ann"),
      siteHeader(1, "hwd-recipe-header"),
      {
        id: "hwd-recipe-title",
        type: "page-header",
        order: 2,
        props: { title: "Долма соган или Пълнен лук", description: "", align: "center", size: "3xl", style: { maxWidth: "2xl", align: "center" } },
      },
      {
        id: "hwd-recipe-meta",
        type: "post-meta",
        order: 3,
        props: {
          category: "Основни",
          author: "healthywithdeni",
          authorPrefix: "Written by",
          date: "6 януари 2025",
          showCategory: true,
          showAuthor: true,
          showDate: true,
          style: { maxWidth: "2xl", align: "center", textAlign: "center" },
        },
      },
      {
        id: "hwd-recipe-image",
        type: "image-block",
        order: 4,
        props: { src: "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=1200", alt: "Долма соган или Пълнен лук", caption: "", size: "full", alignment: "center", style: { maxWidth: "2xl", align: "center" } },
      },
      {
        id: "hwd-recipe-intro",
        type: "text-block",
        order: 5,
        props: {
          content:
            "<p>Осем години откакто създадох това място, реших че е идеалният момент да се завърна активно с нови рецепти. Започваме с нашумялата напоследък рецепта за пълнен лук, естествено през моята призма, а именно – без ориз. Чудесно основно както за специални случаи, така и за спокойни семейни вечери!</p>",
          fontSize: "medium",
          maxWidth: "narrow",
          style: { maxWidth: "2xl", align: "center" },
        },
      },
      {
        id: "hwd-recipe-ingredients",
        type: "ingredients-list",
        order: 6,
        props: {
          title: "Нужните продукти:",
          columns: 1,
          items: [
            { text: "500 г телешка кайма" },
            { text: "2 големи глави лук" },
            { text: "1 морков" },
            { text: "2 с.л. доматено пюре" },
            { text: "1/2 връзка магданоз" },
            { text: "3 с.л. зехтин" },
            { text: "сол и черен пипер на вкус" },
          ],
          style: { maxWidth: "2xl", align: "center" },
        },
      },
      {
        id: "hwd-recipe-method",
        type: "text-block",
        order: 7,
        props: {
          content:
            "<h2>Начин на приготвяне</h2><p>Обелете лука и го сварете целите глави за 8-10 минути, докато омекнат. Отделете люспите внимателно. Запържете ситно нарязания морков и остатъка от лука, добавете каймата и доматеното пюре, подправете със сол и черен пипер. Напълнете люспите лук с готовата плънка, подредете ги в тава и печете на 190°C за около 35 минути. Поднесете топли, поръсени с пресен магданоз.</p>",
          fontSize: "medium",
          maxWidth: "narrow",
          style: { maxWidth: "2xl", align: "center" },
        },
      },
      {
        id: "hwd-recipe-comments",
        type: "comments-section",
        order: 8,
        props: { title: "Коментари", showAvatar: true, allowReplies: true, style: { maxWidth: "2xl", align: "center" } },
      },
      { id: "hwd-recipe-newsletter", ...newsletterBlock(9, "hwd-recipe-newsletter") },
      siteFooter(10, "hwd-recipe-footer"),
    ],
  },
  // -------------------------------------------------------------------------
  // Healthy with Deni – Category archive (Супи)
  // -------------------------------------------------------------------------
  {
    id: "hwd-category",
    name: "HWD · Category (Супи)",
    description: "Category archive: title, tag filter, recipe grid + pagination",
    thumbnail: "",
    components: [
      announcementBar(0, "hwd-cat-ann"),
      siteHeader(1, "hwd-cat-header"),
      {
        id: "hwd-cat-title",
        type: "page-header",
        order: 2,
        props: { title: "Супи", description: "Топли и засищащи супи – от класическа рибена чорба до екзотична тайландска.", align: "left", size: "2xl" },
      },
      {
        id: "hwd-cat-tags",
        type: "category-tags",
        order: 3,
        props: { tags: HWD_CATEGORY_TAGS, style: "minimal", alignment: "left", spacing: "normal" },
      },
      {
        id: "hwd-cat-grid",
        type: "recipe-grid",
        order: 4,
        props: {
          columns: 3,
          showCategory: true,
          showExcerpt: true,
          showMeta: false,
          recipes: [
            { title: "Буябес", excerpt: "Гъста рибна супа с лек провансалски полъх.", image: "https://images.unsplash.com/photo-1547592166-23ac45744acd?w=600", category: "Супи", prepTime: "45 мин", servings: "4" },
            { title: "Супа Том кха", excerpt: "Екзотична тайландска супа с кокосово мляко и лайм.", image: "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=600", category: "Супи", prepTime: "30 мин", servings: "4" },
            { title: "Крем супа от тиква", excerpt: "Кадифена крем супа от печена тиква и джинджифил.", image: "https://images.unsplash.com/photo-1476718406336-bb5a9690ee2a?w=600", category: "Супи", prepTime: "35 мин", servings: "6" },
          ],
        },
      },
      {
        id: "hwd-cat-pagination",
        type: "pagination",
        order: 5,
        props: { currentPage: 1, totalPages: 6, style: "numbers", showPageNumbers: true, maxVisiblePages: 5 },
      },
      siteFooter(6, "hwd-cat-footer"),
    ],
  },
  // -------------------------------------------------------------------------
  // Healthy with Deni – About (За мен)
  // -------------------------------------------------------------------------
  {
    id: "hwd-about",
    name: "HWD · About (За мен)",
    description: "About page: portrait bio, story and social links",
    thumbnail: "",
    components: [
      announcementBar(0, "hwd-about-ann"),
      siteHeader(1, "hwd-about-header"),
      {
        id: "hwd-about-title",
        type: "page-header",
        order: 2,
        props: { title: "За мен", description: "", align: "center", size: "2xl" },
      },
      {
        id: "hwd-about-bio",
        type: "author-bio",
        order: 3,
        props: {
          name: "Дени",
          bio: "Ежедневието на една майка с Хашимото и Инсулинова резистентност. Безглутеново и нисковъглехидратно хранене.",
          image: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400",
          layout: "vertical",
          imageSize: "xl",
          imageShape: "circle",
          alignment: "center",
          backgroundColor: "",
          nameSize: "2xl",
          nameColor: "#111111",
          bioSize: "base",
          bioColor: "#555555",
          padding: "lg",
          showBorder: false,
          borderColor: "#e5e5e5",
          socialLinks: [
            { platform: "Instagram", url: "https://www.instagram.com/healthy_with_deni/" },
            { platform: "Facebook", url: "https://facebook.com/healthywithdeni" },
          ],
        },
      },
      {
        id: "hwd-about-story",
        type: "text-block",
        order: 4,
        props: {
          content:
            "<p>Здравейте! Създадох този блог, за да споделям рецепти, които са вкусни, здравословни и подходящи за моя начин на хранене – безглутеново и нисковъглехидратно. Тук ще намерите ястия за всеки ден, идеи за деца и празнични предложения, приготвени с истински продукти и много любов.</p><p>Надявам се рецептите ми да ви вдъхновят да готвите повече у дома и да се погрижите за себе си и семейството си.</p>",
          fontSize: "medium",
          maxWidth: "narrow",
          style: { maxWidth: "2xl", align: "center" },
        },
      },
      { id: "hwd-about-newsletter", ...newsletterBlock(5, "hwd-about-newsletter") },
      siteFooter(6, "hwd-about-footer"),
    ],
  },
  // -------------------------------------------------------------------------
  // Healthy with Deni – Contact (Контакти)
  // -------------------------------------------------------------------------
  {
    id: "hwd-contact",
    name: "HWD · Contact (Контакти)",
    description: "Contact page: details, social links and newsletter",
    thumbnail: "",
    components: [
      announcementBar(0, "hwd-contact-ann"),
      siteHeader(1, "hwd-contact-header"),
      {
        id: "hwd-contact-title",
        type: "page-header",
        order: 2,
        props: { title: "Контакти", description: "Свържете се с мен за въпроси, идеи и сътрудничество.", align: "center", size: "2xl" },
      },
      {
        id: "hwd-contact-info",
        type: "text-block",
        order: 3,
        props: {
          content:
            '<p style="text-align:center">Имейл: <strong>hello@healthywithdeni.com</strong></p><p style="text-align:center">За реклама и партньорства ми пишете директно или в социалните мрежи.</p>',
          fontSize: "medium",
          maxWidth: "narrow",
          style: { maxWidth: "2xl", align: "center" },
        },
      },
      {
        id: "hwd-contact-social",
        type: "social-links",
        order: 4,
        props: {
          alignment: "center",
          size: "large",
          links: [
            { platform: "Instagram", url: "https://www.instagram.com/healthy_with_deni/" },
            { platform: "Facebook", url: "https://facebook.com/healthywithdeni" },
            { platform: "Mail", url: "mailto:hello@healthywithdeni.com" },
          ],
        },
      },
      { id: "hwd-contact-newsletter", ...newsletterBlock(5, "hwd-contact-newsletter") },
      siteFooter(6, "hwd-contact-footer"),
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
