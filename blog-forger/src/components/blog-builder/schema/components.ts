/**
 * Central registry: for every component type, its display label, palette group,
 * default props, and the list of editable fields. This is the single source of
 * truth for both default creation and the Property Panel.
 */
import type { ComponentType } from "../types";
import type { FieldDef, SelectOption } from "./fields";

export interface ComponentSchemaEntry {
  label: string;
  group: string;
  defaults: Record<string, unknown>;
  fields: FieldDef[];
}

const TITLE_SIZE: SelectOption[] = [
  { label: "Small", value: "sm" },
  { label: "Base", value: "base" },
  { label: "Large", value: "lg" },
  { label: "XL", value: "xl" },
  { label: "2XL", value: "2xl" },
  { label: "3XL", value: "3xl" },
];
const FONT_FAMILY: SelectOption[] = [
  { label: "Heading", value: "heading" },
  { label: "Body", value: "body" },
  { label: "Monospace", value: "mono" },
];
const ALIGN: SelectOption[] = [
  { label: "Left", value: "left" },
  { label: "Center", value: "center" },
  { label: "Right", value: "right" },
];
const COLUMNS_2_4: SelectOption[] = [
  { label: "2 columns", value: 2 },
  { label: "3 columns", value: 3 },
  { label: "4 columns", value: 4 },
];
const SOCIAL_PLATFORMS: SelectOption[] = [
  { label: "Facebook", value: "Facebook" },
  { label: "Instagram", value: "Instagram" },
  { label: "Twitter", value: "Twitter" },
  { label: "YouTube", value: "YouTube" },
  { label: "LinkedIn", value: "LinkedIn" },
  { label: "Pinterest", value: "Pinterest" },
  { label: "TikTok", value: "TikTok" },
  { label: "Email", value: "Mail" },
  { label: "Website", value: "Website" },
];

const linkItem = () => ({ label: "New link", link: "#" });

export const COMPONENT_SCHEMA: Record<ComponentType, ComponentSchemaEntry> = {
  header: {
    label: "Header",
    group: "Layout",
    defaults: {
      title: "My Blog",
      logo: "",
      titleSize: "xl",
      titleFont: "heading",
      titleColor: "#111111",
      titleAlign: "left",
      logoSize: "md",
      logoSpacing: "normal",
      leftWidth: 20,
      centerWidth: 60,
      rightWidth: 20,
      showMenu: true,
      showSearch: true,
      sticky: false,
      backgroundColor: "#ffffff",
      navItems: [
        { label: "Home", link: "/" },
        { label: "Recipes", link: "/recipes" },
        { label: "About", link: "/about" },
        { label: "Contact", link: "/contact" },
      ],
    },
    fields: [
      { key: "title", label: "Site title", control: "text" },
      { key: "logo", label: "Logo", control: "image" },
      { key: "titleSize", label: "Title size", control: "select", options: TITLE_SIZE },
      { key: "titleFont", label: "Title font", control: "select", options: FONT_FAMILY },
      { key: "titleColor", label: "Title color", control: "color" },
      { key: "titleAlign", label: "Title align", control: "select", options: ALIGN },
      { key: "logoSize", label: "Logo size", control: "select", options: [
        { label: "Small", value: "sm" }, { label: "Medium", value: "md" }, { label: "Large", value: "lg" }, { label: "XL", value: "xl" },
      ] },
      { key: "logoSpacing", label: "Logo spacing", control: "select", options: [
        { label: "Tight", value: "tight" }, { label: "Normal", value: "normal" }, { label: "Relaxed", value: "relaxed" }, { label: "Loose", value: "loose" },
      ] },
      { key: "leftWidth", label: "Left width %", control: "slider", min: 0, max: 100, step: 5, group: "Layout" },
      { key: "centerWidth", label: "Center width %", control: "slider", min: 0, max: 100, step: 5, group: "Layout" },
      { key: "rightWidth", label: "Right width %", control: "slider", min: 0, max: 100, step: 5, group: "Layout" },
      { key: "backgroundColor", label: "Background", control: "color" },
      { key: "showMenu", label: "Show menu", control: "switch", group: "Layout" },
      { key: "showSearch", label: "Show search", control: "switch", group: "Layout" },
      { key: "sticky", label: "Sticky header", control: "switch", group: "Layout" },
      {
        key: "navItems", label: "Menu items", control: "list", addLabel: "Add item",
        newItem: linkItem,
        itemLabel: (item) => (item.label as string) || "Item",
        itemFields: [
          { key: "label", label: "Label", control: "text" },
          { key: "link", label: "Link", control: "text" },
        ],
      },
    ],
  },

  hero: {
    label: "Hero Section",
    group: "Layout",
    defaults: {
      title: "Welcome to Our Blog",
      subtitle: "Discover amazing content and stories",
      backgroundImage: "",
      overlayOpacity: 0.6,
      alignment: "center",
      showSearch: true,
    },
    fields: [
      { key: "title", label: "Title", control: "text" },
      { key: "subtitle", label: "Subtitle", control: "textarea" },
      { key: "backgroundImage", label: "Background image", control: "image" },
      { key: "overlayOpacity", label: "Overlay opacity", control: "slider", min: 0, max: 1, step: 0.05 },
      { key: "alignment", label: "Alignment", control: "select", options: ALIGN },
      { key: "showSearch", label: "Show search", control: "switch" },
    ],
  },

  navigation: {
    label: "Navigation",
    group: "Layout",
    defaults: {
      items: [
        { label: "Home", link: "/" },
        { label: "Recipes", link: "/recipes" },
        { label: "About", link: "/about" },
        { label: "Contact", link: "/contact" },
      ],
      style: "horizontal",
      alignment: "left",
    },
    fields: [
      { key: "style", label: "Orientation", control: "select", options: [
        { label: "Horizontal", value: "horizontal" }, { label: "Vertical", value: "vertical" },
      ] },
      { key: "alignment", label: "Alignment", control: "select", options: ALIGN },
      {
        key: "items", label: "Links", control: "list", addLabel: "Add link", newItem: linkItem,
        itemLabel: (item) => (item.label as string) || "Link",
        itemFields: [
          { key: "label", label: "Label", control: "text" },
          { key: "link", label: "Link", control: "text" },
        ],
      },
    ],
  },

  "text-block": {
    label: "Text Block",
    group: "Content",
    defaults: {
      content: "<p>Start writing your content here...</p>",
      fontSize: "medium",
      maxWidth: "full",
    },
    fields: [
      { key: "content", label: "Content", control: "richtext" },
      { key: "fontSize", label: "Font size", control: "select", options: [
        { label: "Small", value: "small" }, { label: "Medium", value: "medium" }, { label: "Large", value: "large" },
      ] },
      { key: "maxWidth", label: "Max width", control: "select", options: [
        { label: "Full", value: "full" }, { label: "Medium", value: "medium" }, { label: "Narrow", value: "narrow" },
      ] },
    ],
  },

  "image-block": {
    label: "Image",
    group: "Content",
    defaults: { src: "", alt: "", caption: "", size: "medium", alignment: "left" },
    fields: [
      { key: "src", label: "Image", control: "image" },
      { key: "alt", label: "Alt text", control: "text" },
      { key: "caption", label: "Caption", control: "text" },
      { key: "size", label: "Size", control: "select", options: [
        { label: "Small", value: "small" }, { label: "Medium", value: "medium" }, { label: "Large", value: "large" }, { label: "Full", value: "full" },
      ] },
      { key: "alignment", label: "Alignment", control: "select", options: ALIGN },
    ],
  },

  "image-gallery": {
    label: "Image Gallery",
    group: "Content",
    defaults: {
      columns: 4,
      showOverlay: true,
      images: [
        { src: "https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=400", alt: "Food 1", category: "Healthy" },
        { src: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400", alt: "Food 2", category: "Quick" },
        { src: "https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?w=400", alt: "Food 3", category: "Dessert" },
        { src: "https://images.unsplash.com/photo-1476224203421-9ac39bcb3327?w=400", alt: "Food 4", category: "Main" },
      ],
    },
    fields: [
      { key: "columns", label: "Columns", control: "select", options: COLUMNS_2_4 },
      { key: "showOverlay", label: "Show overlay", control: "switch" },
      {
        key: "images", label: "Images", control: "list", addLabel: "Add image",
        newItem: () => ({ src: "", alt: "", category: "" }),
        itemLabel: (item) => (item.category as string) || (item.alt as string) || "Image",
        itemFields: [
          { key: "src", label: "Image", control: "image" },
          { key: "alt", label: "Alt text", control: "text" },
          { key: "category", label: "Label", control: "text" },
        ],
      },
    ],
  },

  "category-cards": {
    label: "Category Cards",
    group: "Content",
    defaults: {
      columns: 3,
      categories: [
        { name: "Breakfast", image: "https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?w=400", link: "#", description: "" },
        { name: "Lunch", image: "https://images.unsplash.com/photo-1547592180-85f173990554?w=400", link: "#", description: "" },
        { name: "Dinner", image: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=400", link: "#", description: "" },
      ],
    },
    fields: [
      { key: "columns", label: "Columns", control: "select", options: COLUMNS_2_4 },
      {
        key: "categories", label: "Categories", control: "list", addLabel: "Add category",
        newItem: () => ({ name: "New category", image: "", link: "#", description: "" }),
        itemLabel: (item) => (item.name as string) || "Category",
        itemFields: [
          { key: "name", label: "Name", control: "text" },
          { key: "image", label: "Image", control: "image" },
          { key: "link", label: "Link", control: "text" },
          { key: "description", label: "Description", control: "text" },
        ],
      },
    ],
  },

  "blog-list": {
    label: "Blog Posts",
    group: "Content",
    defaults: {
      layout: "list",
      showImage: true,
      showExcerpt: true,
      showCategory: true,
      showDate: true,
      posts: [
        { title: "Delicious Recipe Title", excerpt: "Lorem ipsum dolor sit amet, consectetur adipiscing elit.", image: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400", category: "Main Course", date: "Jan 15, 2026" },
        { title: "Another Amazing Dish", excerpt: "Ut enim ad minim veniam, quis nostrud exercitation ullamco.", image: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=400", category: "Appetizer", date: "Jan 12, 2026" },
      ],
    },
    fields: [
      { key: "layout", label: "Layout", control: "select", options: [
        { label: "List", value: "list" }, { label: "Grid", value: "grid" },
      ] },
      { key: "showImage", label: "Show image", control: "switch" },
      { key: "showExcerpt", label: "Show excerpt", control: "switch" },
      { key: "showCategory", label: "Show category", control: "switch" },
      { key: "showDate", label: "Show date", control: "switch" },
      {
        key: "posts", label: "Posts", control: "list", addLabel: "Add post",
        newItem: () => ({ title: "New post", excerpt: "", image: "", category: "", date: "" }),
        itemLabel: (item) => (item.title as string) || "Post",
        itemFields: [
          { key: "title", label: "Title", control: "text" },
          { key: "excerpt", label: "Excerpt", control: "textarea" },
          { key: "image", label: "Image", control: "image" },
          { key: "category", label: "Category", control: "text" },
          { key: "date", label: "Date", control: "text" },
        ],
      },
    ],
  },

  "recipe-card": {
    label: "Recipe Card",
    group: "Content",
    defaults: {
      recipe: { title: "Delicious Recipe", excerpt: "A wonderful recipe that everyone will love.", image: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400", category: "Main Course", prepTime: "15 min", cookTime: "30 min", servings: "4" },
      showCategory: true,
      showExcerpt: true,
      showMeta: true,
    },
    fields: [
      { key: "recipe.title", label: "Title", control: "text" },
      { key: "recipe.category", label: "Category", control: "text" },
      { key: "recipe.excerpt", label: "Excerpt", control: "textarea" },
      { key: "recipe.image", label: "Image", control: "image" },
      { key: "recipe.prepTime", label: "Prep time", control: "text" },
      { key: "recipe.cookTime", label: "Cook time", control: "text" },
      { key: "recipe.servings", label: "Servings", control: "text" },
      { key: "showCategory", label: "Show category", control: "switch" },
      { key: "showExcerpt", label: "Show excerpt", control: "switch" },
      { key: "showMeta", label: "Show meta", control: "switch" },
    ],
  },

  "recipe-grid": {
    label: "Recipe Grid",
    group: "Content",
    defaults: {
      columns: 3,
      showCategory: true,
      showExcerpt: true,
      showMeta: false,
      recipes: [
        { title: "Recipe One", excerpt: "Delicious and easy to make.", image: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400", category: "Desserts", prepTime: "10 min", servings: "2" },
        { title: "Recipe Two", excerpt: "Perfect for any occasion.", image: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=400", category: "Main Course", prepTime: "25 min", servings: "4" },
        { title: "Recipe Three", excerpt: "A family favorite.", image: "https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=400", category: "Appetizers", prepTime: "15 min", servings: "6" },
      ],
    },
    fields: [
      { key: "columns", label: "Columns", control: "select", options: COLUMNS_2_4 },
      { key: "showCategory", label: "Show category", control: "switch" },
      { key: "showExcerpt", label: "Show excerpt", control: "switch" },
      { key: "showMeta", label: "Show meta", control: "switch" },
      {
        key: "recipes", label: "Recipes", control: "list", addLabel: "Add recipe",
        newItem: () => ({ title: "New recipe", excerpt: "", image: "", category: "", prepTime: "", servings: "" }),
        itemLabel: (item) => (item.title as string) || "Recipe",
        itemFields: [
          { key: "title", label: "Title", control: "text" },
          { key: "excerpt", label: "Excerpt", control: "textarea" },
          { key: "image", label: "Image", control: "image" },
          { key: "category", label: "Category", control: "text" },
          { key: "prepTime", label: "Prep time", control: "text" },
          { key: "servings", label: "Servings", control: "text" },
        ],
      },
    ],
  },

  "popular-recipes": {
    label: "Popular Recipes",
    group: "Sidebar",
    defaults: {
      title: "Popular Recipes",
      maxItems: 5,
      showThumbnails: true,
      recipes: [
        { title: "Chocolate Cake", image: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=100", link: "#" },
        { title: "Pasta Carbonara", image: "https://images.unsplash.com/photo-1612874742237-6526221588e3?w=100", link: "#" },
        { title: "Greek Salad", image: "https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?w=100", link: "#" },
        { title: "Chicken Soup", image: "https://images.unsplash.com/photo-1547592166-23ac45744acd?w=100", link: "#" },
        { title: "Apple Pie", image: "https://images.unsplash.com/photo-1535920527002-b35e96722eb9?w=100", link: "#" },
      ],
    },
    fields: [
      { key: "title", label: "Title", control: "text" },
      { key: "maxItems", label: "Max items", control: "slider", min: 1, max: 10, step: 1 },
      { key: "showThumbnails", label: "Show thumbnails", control: "switch" },
      {
        key: "recipes", label: "Recipes", control: "list", addLabel: "Add recipe",
        newItem: () => ({ title: "New recipe", image: "", link: "#" }),
        itemLabel: (item) => (item.title as string) || "Recipe",
        itemFields: [
          { key: "title", label: "Title", control: "text" },
          { key: "image", label: "Thumbnail", control: "image" },
          { key: "link", label: "Link", control: "text" },
        ],
      },
    ],
  },

  sidebar: {
    label: "Sidebar",
    group: "Sidebar",
    defaults: {
      title: "Popular Posts",
      links: [
        { label: "Recipe One", link: "#" },
        { label: "Recipe Two", link: "#" },
        { label: "Recipe Three", link: "#" },
      ],
      showAbout: true,
      aboutTitle: "About Me",
      aboutText: "A short bio about the author goes here.",
      aboutImage: "",
    },
    fields: [
      { key: "title", label: "Links title", control: "text" },
      {
        key: "links", label: "Links", control: "list", addLabel: "Add link", newItem: linkItem,
        itemLabel: (item) => (item.label as string) || "Link",
        itemFields: [
          { key: "label", label: "Label", control: "text" },
          { key: "link", label: "Link", control: "text" },
        ],
      },
      { key: "showAbout", label: "Show about block", control: "switch", group: "About" },
      { key: "aboutTitle", label: "About title", control: "text", group: "About" },
      { key: "aboutText", label: "About text", control: "textarea", group: "About" },
      { key: "aboutImage", label: "About image", control: "image", group: "About" },
    ],
  },

  newsletter: {
    label: "Newsletter",
    group: "Content",
    defaults: {
      title: "Sign up for email updates",
      subtitle: "Get the latest recipes delivered to your inbox",
      buttonText: "Sign Up",
      placeholder: "Enter your email",
      backgroundColor: "#111111",
      showImage: false,
      image: "",
    },
    fields: [
      { key: "title", label: "Title", control: "text" },
      { key: "subtitle", label: "Subtitle", control: "textarea" },
      { key: "buttonText", label: "Button text", control: "text" },
      { key: "placeholder", label: "Input placeholder", control: "text" },
      { key: "backgroundColor", label: "Background", control: "color" },
      { key: "showImage", label: "Show image", control: "switch" },
      { key: "image", label: "Image", control: "image" },
    ],
  },

  "contact-form": {
    label: "Contact Form",
    group: "Content",
    defaults: {
      title: "Get in touch",
      subtitle: "Have a question? Send us a message.",
      buttonText: "Send message",
      showSubject: true,
      backgroundColor: "",
    },
    fields: [
      { key: "title", label: "Title", control: "text" },
      { key: "subtitle", label: "Subtitle", control: "textarea" },
      { key: "buttonText", label: "Button text", control: "text" },
      { key: "showSubject", label: "Show subject field", control: "switch" },
      { key: "backgroundColor", label: "Background", control: "color" },
    ],
  },

  "author-bio": {
    label: "Author Bio",
    group: "Sidebar",
    defaults: {
      name: "Author Name",
      bio: "A passionate food blogger sharing delicious recipes and culinary adventures.",
      image: "",
      layout: "responsive",
      imageSize: "md",
      imageShape: "circle",
      alignment: "left",
      backgroundColor: "#f5f5f5",
      nameSize: "lg",
      nameColor: "#000000",
      bioSize: "sm",
      bioColor: "#666666",
      padding: "md",
      showBorder: false,
      borderColor: "#e5e5e5",
      socialLinks: [],
    },
    fields: [
      { key: "name", label: "Name", control: "text" },
      { key: "bio", label: "Bio", control: "textarea" },
      { key: "image", label: "Image", control: "image" },
      { key: "layout", label: "Layout", control: "select", options: [
        { label: "Horizontal", value: "horizontal" }, { label: "Vertical", value: "vertical" }, { label: "Responsive", value: "responsive" },
      ] },
      { key: "imageSize", label: "Image size", control: "select", options: [
        { label: "Small", value: "sm" }, { label: "Medium", value: "md" }, { label: "Large", value: "lg" }, { label: "XL", value: "xl" },
      ] },
      { key: "imageShape", label: "Image shape", control: "select", options: [
        { label: "Circle", value: "circle" }, { label: "Rounded", value: "rounded" }, { label: "Square", value: "square" },
      ] },
      { key: "alignment", label: "Alignment", control: "select", options: ALIGN },
      { key: "backgroundColor", label: "Background", control: "color" },
      { key: "nameSize", label: "Name size", control: "select", options: TITLE_SIZE.slice(0, 5) },
      { key: "nameColor", label: "Name color", control: "color" },
      { key: "bioSize", label: "Bio size", control: "select", options: [
        { label: "XS", value: "xs" }, { label: "Small", value: "sm" }, { label: "Base", value: "base" }, { label: "Large", value: "lg" },
      ] },
      { key: "bioColor", label: "Bio color", control: "color" },
      { key: "padding", label: "Padding", control: "select", options: [
        { label: "None", value: "none" }, { label: "Small", value: "sm" }, { label: "Medium", value: "md" }, { label: "Large", value: "lg" }, { label: "XL", value: "xl" },
      ] },
      { key: "showBorder", label: "Show border", control: "switch" },
      { key: "borderColor", label: "Border color", control: "color" },
      {
        key: "socialLinks", label: "Social links", control: "list", addLabel: "Add social link",
        newItem: () => ({ platform: "Instagram", url: "" }),
        itemLabel: (item) => (item.platform as string) || "Social",
        itemFields: [
          { key: "platform", label: "Platform", control: "select", options: SOCIAL_PLATFORMS },
          { key: "url", label: "URL", control: "text" },
        ],
      },
    ],
  },

  "search-bar": {
    label: "Search Bar",
    group: "Content",
    defaults: { placeholder: "Search...", style: "minimal" },
    fields: [
      { key: "placeholder", label: "Placeholder", control: "text" },
      { key: "style", label: "Style", control: "select", options: [
        { label: "Minimal", value: "minimal" }, { label: "Rounded", value: "rounded" }, { label: "Boxed", value: "boxed" },
      ] },
    ],
  },

  "social-links": {
    label: "Social Links",
    group: "Content",
    defaults: {
      links: [
        { platform: "Facebook", url: "#" },
        { platform: "Instagram", url: "#" },
        { platform: "Twitter", url: "#" },
        { platform: "Mail", url: "#" },
      ],
      size: "medium",
      alignment: "center",
    },
    fields: [
      { key: "size", label: "Icon size", control: "select", options: [
        { label: "Small", value: "small" }, { label: "Medium", value: "medium" }, { label: "Large", value: "large" },
      ] },
      { key: "alignment", label: "Alignment", control: "select", options: ALIGN },
      {
        key: "links", label: "Links", control: "list", addLabel: "Add link",
        newItem: () => ({ platform: "Facebook", url: "#" }),
        itemLabel: (item) => (item.platform as string) || "Link",
        itemFields: [
          { key: "platform", label: "Platform", control: "select", options: SOCIAL_PLATFORMS },
          { key: "url", label: "URL", control: "text" },
        ],
      },
    ],
  },

  "comments-section": {
    label: "Comments Section",
    group: "Content",
    defaults: {
      title: "Comments",
      showAvatar: true,
      allowReplies: true,
      comments: [
        { author: "User 1", timeAgo: "2 hours ago", content: "Great article! Thanks for sharing." },
        { author: "User 2", timeAgo: "5 hours ago", content: "I tried this recipe and it was delicious." },
        { author: "User 3", timeAgo: "1 day ago", content: "Looks amazing, can't wait to make it." },
      ],
    },
    fields: [
      { key: "title", label: "Heading", control: "text" },
      { key: "showAvatar", label: "Show avatar", control: "switch" },
      { key: "allowReplies", label: "Allow replies", control: "switch" },
      {
        key: "comments", label: "Comments", control: "list", addLabel: "Add comment",
        newItem: () => ({ author: "New user", timeAgo: "just now", content: "" }),
        itemLabel: (item) => (item.author as string) || "Comment",
        itemFields: [
          { key: "author", label: "Author", control: "text" },
          { key: "timeAgo", label: "Time", control: "text" },
          { key: "content", label: "Content", control: "textarea" },
        ],
      },
    ],
  },

  divider: {
    label: "Divider",
    group: "Utility",
    defaults: { style: "solid", color: "", width: "full" },
    fields: [
      { key: "style", label: "Style", control: "select", options: [
        { label: "Solid", value: "solid" }, { label: "Dashed", value: "dashed" }, { label: "Dotted", value: "dotted" },
      ] },
      { key: "width", label: "Width", control: "select", options: [
        { label: "Full", value: "full" }, { label: "Medium", value: "medium" }, { label: "Narrow", value: "narrow" },
      ] },
      { key: "color", label: "Color", control: "color" },
    ],
  },

  spacer: {
    label: "Spacer",
    group: "Utility",
    defaults: { height: 40 },
    fields: [
      { key: "height", label: "Height", control: "slider", min: 0, max: 200, step: 4, unit: "px" },
    ],
  },

  footer: {
    label: "Footer",
    group: "Layout",
    defaults: {
      copyrightText: "© 2026 Blog Name. All rights reserved.",
      backgroundColor: "",
      showSocialLinks: true,
      socialLinks: [
        { platform: "Facebook", url: "#" },
        { platform: "Instagram", url: "#" },
        { platform: "Twitter", url: "#" },
      ],
      showNavigation: false,
      navItems: [],
    },
    fields: [
      { key: "copyrightText", label: "Copyright text", control: "text" },
      { key: "backgroundColor", label: "Background", control: "color" },
      { key: "showSocialLinks", label: "Show social links", control: "switch" },
      {
        key: "socialLinks", label: "Social links", control: "list", addLabel: "Add social link",
        newItem: () => ({ platform: "Facebook", url: "#" }),
        itemLabel: (item) => (item.platform as string) || "Social",
        itemFields: [
          { key: "platform", label: "Platform", control: "select", options: SOCIAL_PLATFORMS },
          { key: "url", label: "URL", control: "text" },
        ],
      },
      { key: "showNavigation", label: "Show navigation", control: "switch" },
      {
        key: "navItems", label: "Navigation", control: "list", addLabel: "Add link", newItem: linkItem,
        itemLabel: (item) => (item.label as string) || "Link",
        itemFields: [
          { key: "label", label: "Label", control: "text" },
          { key: "link", label: "Link", control: "text" },
        ],
      },
    ],
  },

  "announcement-bar": {
    label: "Announcement Bar",
    group: "Layout",
    defaults: {
      text: "Announcement text here",
      linkText: "Learn more",
      linkUrl: "#",
      backgroundColor: "#111111",
      textColor: "#ffffff",
      showIcon: false,
    },
    fields: [
      { key: "text", label: "Text", control: "text" },
      { key: "linkText", label: "Link text", control: "text" },
      { key: "linkUrl", label: "Link URL", control: "text" },
      { key: "backgroundColor", label: "Background", control: "color" },
      { key: "textColor", label: "Text color", control: "color" },
      { key: "showIcon", label: "Show icon", control: "switch" },
    ],
  },

  "category-tags": {
    label: "Category Tags",
    group: "Content",
    defaults: {
      tags: [
        { label: "Breakfast", link: "#" },
        { label: "Lunch", link: "#" },
        { label: "Dinner", link: "#" },
        { label: "Desserts", link: "#" },
        { label: "Snacks", link: "#" },
      ],
      style: "pills",
      alignment: "center",
      spacing: "normal",
    },
    fields: [
      { key: "style", label: "Style", control: "select", options: [
        { label: "Pills", value: "pills" }, { label: "Underline", value: "underline" }, { label: "Minimal", value: "minimal" },
      ] },
      { key: "alignment", label: "Alignment", control: "select", options: ALIGN },
      { key: "spacing", label: "Spacing", control: "select", options: [
        { label: "Compact", value: "compact" }, { label: "Normal", value: "normal" }, { label: "Relaxed", value: "relaxed" },
      ] },
      {
        key: "tags", label: "Tags", control: "list", addLabel: "Add tag", newItem: linkItem,
        itemLabel: (item) => (item.label as string) || "Tag",
        itemFields: [
          { key: "label", label: "Label", control: "text" },
          { key: "link", label: "Link", control: "text" },
        ],
      },
    ],
  },

  "recipe-list": {
    label: "Recipe List",
    group: "Content",
    defaults: {
      layout: "list",
      showImage: true,
      showExcerpt: true,
      showCategory: true,
      showDate: false,
      imagePosition: "left",
      recipes: [
        { title: "Delicious Recipe", excerpt: "This is a wonderful recipe that everyone will love.", image: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400", category: "Main Dishes", date: "2026-01-18" },
        { title: "Quick & Easy Meal", excerpt: "A fast and simple recipe for busy weeknights.", image: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400", category: "Quick Meals", date: "2026-01-17" },
      ],
    },
    fields: [
      { key: "layout", label: "Layout", control: "select", options: [
        { label: "List", value: "list" }, { label: "Grid", value: "grid" },
      ] },
      { key: "imagePosition", label: "Image position", control: "select", options: [
        { label: "Left", value: "left" }, { label: "Top", value: "top" },
      ] },
      { key: "showImage", label: "Show image", control: "switch" },
      { key: "showExcerpt", label: "Show excerpt", control: "switch" },
      { key: "showCategory", label: "Show category", control: "switch" },
      { key: "showDate", label: "Show date", control: "switch" },
      {
        key: "recipes", label: "Recipes", control: "list", addLabel: "Add recipe",
        newItem: () => ({ title: "New recipe", excerpt: "", image: "", category: "", date: "" }),
        itemLabel: (item) => (item.title as string) || "Recipe",
        itemFields: [
          { key: "title", label: "Title", control: "text" },
          { key: "excerpt", label: "Excerpt", control: "textarea" },
          { key: "image", label: "Image", control: "image" },
          { key: "category", label: "Category", control: "text" },
          { key: "date", label: "Date", control: "text" },
        ],
      },
    ],
  },

  pagination: {
    label: "Pagination",
    group: "Utility",
    defaults: { currentPage: 1, totalPages: 10, style: "numbers", showPageNumbers: true, maxVisiblePages: 5 },
    fields: [
      { key: "style", label: "Style", control: "select", options: [
        { label: "Numbers", value: "numbers" }, { label: "Prev / Next", value: "prev-next" }, { label: "Load more", value: "load-more" },
      ] },
      { key: "currentPage", label: "Current page", control: "number", min: 1 },
      { key: "totalPages", label: "Total pages", control: "number", min: 1 },
      { key: "maxVisiblePages", label: "Max visible", control: "slider", min: 1, max: 10, step: 1 },
      { key: "showPageNumbers", label: "Show page numbers", control: "switch" },
    ],
  },

  "two-column-layout": {
    label: "Two Column Layout",
    group: "Layout",
    defaults: { leftWidth: 70, rightWidth: 30, gap: 40, reverseOnMobile: false, leftContent: [], rightContent: [] },
    fields: [
      { key: "leftWidth", label: "Left width %", control: "slider", min: 10, max: 90, step: 5 },
      { key: "rightWidth", label: "Right width %", control: "slider", min: 10, max: 90, step: 5 },
      { key: "gap", label: "Gap", control: "slider", min: 0, max: 96, step: 4, unit: "px" },
      { key: "reverseOnMobile", label: "Reverse on mobile", control: "switch" },
    ],
  },

  "post-meta": {
    label: "Post Meta",
    group: "Content",
    defaults: {
      author: "healthywithdeni",
      date: "January 6, 2025",
      category: "Основни",
      authorPrefix: "Written by",
      showAuthor: true,
      showDate: true,
      showCategory: true,
    },
    fields: [
      { key: "category", label: "Category", control: "text" },
      { key: "author", label: "Author", control: "text" },
      { key: "authorPrefix", label: "Author prefix", control: "text" },
      { key: "date", label: "Date", control: "text" },
      { key: "showCategory", label: "Show category", control: "switch" },
      { key: "showAuthor", label: "Show author", control: "switch" },
      { key: "showDate", label: "Show date", control: "switch" },
    ],
  },

  "page-header": {
    label: "Page Header",
    group: "Layout",
    defaults: { title: "Page Title", description: "", align: "left", size: "2xl" },
    fields: [
      { key: "title", label: "Title", control: "text" },
      { key: "description", label: "Description", control: "textarea" },
      { key: "align", label: "Alignment", control: "select", options: ALIGN },
      { key: "size", label: "Title size", control: "select", options: [
        { label: "Large", value: "lg" }, { label: "XL", value: "xl" }, { label: "2XL", value: "2xl" }, { label: "3XL", value: "3xl" },
      ] },
    ],
  },

  "ingredients-list": {
    label: "Ingredients",
    group: "Content",
    defaults: {
      title: "Ingredients",
      columns: 1,
      items: [
        { text: "500 g minced beef" },
        { text: "2 large onions" },
        { text: "4 tbsp tomato paste" },
      ],
    },
    fields: [
      { key: "title", label: "Title", control: "text" },
      { key: "columns", label: "Columns", control: "select", options: [
        { label: "1 column", value: 1 }, { label: "2 columns", value: 2 },
      ] },
      {
        key: "items", label: "Items", control: "list", addLabel: "Add item",
        newItem: () => ({ text: "" }),
        itemLabel: (item) => (item.text as string) || "Item",
        itemFields: [
          { key: "text", label: "Text", control: "text" },
        ],
      },
    ],
  },
};
