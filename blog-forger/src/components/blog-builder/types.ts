export type ComponentType = 
  | 'header'
  | 'hero'
  | 'navigation'
  | 'text-block'
  | 'image-block'
  | 'image-gallery'
  | 'category-cards'
  | 'blog-list'
  | 'recipe-card'
  | 'recipe-grid'
  | 'popular-recipes'
  | 'sidebar'
  | 'newsletter'
  | 'contact-form'
  | 'footer'
  | 'spacer'
  | 'divider'
  | 'author-bio'
  | 'search-bar'
  | 'social-links'
  | 'comments-section'
  | 'announcement-bar'
  | 'category-tags'
  | 'recipe-list'
  | 'pagination'
  | 'two-column-layout'
  | 'post-meta'
  | 'page-header'
  | 'ingredients-list'
  | 'recipe-details'
  | 'share-buttons'
  | 'like-button';

export interface BlogComponent {
  id: string;
  type: ComponentType;
  props: Record<string, unknown>;
  order: number;
  /** Set when linked to a shared block (props are then the shared block's content). */
  sharedId?: string;
  // Optional callbacks for nested components (like two-column layout)
  onSelect?: (id: string) => void;
  onDelete?: (id: string) => void;
  selectedId?: string | null;
}

export interface HeaderProps {
  logo: string;
  logoSize: 'sm' | 'md' | 'lg' | 'xl';
  logoSpacing: 'tight' | 'normal' | 'relaxed' | 'loose';
  title: string;
  titleSize: 'sm' | 'base' | 'lg' | 'xl' | '2xl' | '3xl';
  titleFont: 'heading' | 'body' | 'mono';
  titleColor: string;
  titleAlign: 'left' | 'center' | 'right';
  leftWidth: number;
  centerWidth: number;
  rightWidth: number;
  navItems: { label: string; link: string }[];
  showMenu: boolean;
  showSearch: boolean;
  sticky: boolean;
  backgroundColor: string;
}

export interface HeroProps {
  title: string;
  subtitle: string;
  backgroundImage: string;
  showSearch: boolean;
  alignment: 'left' | 'center' | 'right';
  overlayOpacity: number;
}

export interface NavigationProps {
  items: { label: string; link: string }[];
  variant: 'horizontal' | 'dropdown';
  alignment: 'left' | 'center' | 'right';
}

export interface TextBlockProps {
  content: string;
  fontSize: 'small' | 'medium' | 'large';
  maxWidth: 'full' | 'narrow' | 'medium';
}

export interface ImageBlockProps {
  src: string;
  alt: string;
  caption: string;
  size: 'small' | 'medium' | 'large' | 'full';
  alignment: 'left' | 'center' | 'right';
}

export interface ImageGalleryProps {
  images: { src: string; alt: string; category: string }[];
  columns: 2 | 3 | 4;
  showOverlay: boolean;
}

export interface CategoryCardsProps {
  categories: { name: string; image: string; link: string }[];
  columns: 2 | 3 | 4;
}

export interface BlogListProps {
  layout: 'grid' | 'list';
  showImage: boolean;
  showExcerpt: boolean;
  showCategory: boolean;
  postsPerPage: number;
}

export interface SidebarProps {
  widgets: ('popular' | 'author' | 'categories' | 'tags' | 'newsletter')[];
  position: 'left' | 'right';
}

export interface NewsletterProps {
  title: string;
  subtitle: string;
  buttonText: string;
  backgroundColor: string;
  showImage: boolean;
}

export interface FooterProps {
  showSocialLinks: boolean;
  showNavigation: boolean;
  copyrightText: string;
  backgroundColor: string;
}

export interface SpacerProps {
  height: number;
}

export interface DividerProps {
  variant: 'solid' | 'dashed' | 'dotted';
  color: string;
  width: 'full' | 'medium' | 'narrow';
}

export interface AuthorBioProps {
  name: string;
  bio: string;
  image: string;
  showSocialLinks: boolean;
  layout: 'horizontal' | 'vertical' | 'responsive';
  imageSize: 'sm' | 'md' | 'lg' | 'xl';
  imageShape: 'circle' | 'rounded' | 'square';
  alignment: 'left' | 'center' | 'right';
  backgroundColor: string;
  nameSize: 'sm' | 'base' | 'lg' | 'xl' | '2xl';
  nameColor: string;
  bioSize: 'xs' | 'sm' | 'base' | 'lg';
  bioColor: string;
  padding: 'none' | 'sm' | 'md' | 'lg' | 'xl';
  showBorder: boolean;
  borderColor: string;
  socialLinks: { platform: string; url: string }[];
}

export interface SearchBarProps {
  placeholder: string;
  variant: 'minimal' | 'rounded' | 'boxed';
}

export interface SocialLinksProps {
  links: { platform: string; url: string }[];
  style: 'icons' | 'buttons';
  size: 'small' | 'medium' | 'large';
}

export interface CommentsSectionProps {
  allowReplies: boolean;
  showAvatar: boolean;
  requireApproval: boolean;
}

export interface Recipe {
  id: string;
  title: string;
  excerpt: string;
  image: string;
  category: string;
  prepTime?: string;
  cookTime?: string;
  servings?: string;
  link: string;
}

export interface RecipeCardProps {
  recipe: Recipe;
  showCategory: boolean;
  showExcerpt: boolean;
  showMeta: boolean;
}

export interface RecipeGridProps {
  recipes: Recipe[];
  columns: 2 | 3 | 4;
  showCategory: boolean;
  showExcerpt: boolean;
  showMeta: boolean;
}

export interface PopularRecipesProps {
  recipes: Recipe[];
  title: string;
  maxItems: number;
  showThumbnails: boolean;
}

export interface Template {
  id: string;
  name: string;
  description: string;
  thumbnail: string;
  components: BlogComponent[];
}

export interface Theme {
  id: string;
  name: string;
  colors: {
    primary: string;
    secondary: string;
    background: string;
    text: string;
    accent: string;
  };
  fonts: {
    heading: string;
    body: string;
    /** Small uppercase labels, navigation and chips. Defaults to the body font. */
    ui?: string;
    /** Weight of running text (100-900). Unset keeps the browser default (400). */
    bodyWeight?: number;
  };
}

// New component interfaces for Healthy with Deni style blog
export interface AnnouncementBarProps {
  text: string;
  linkText: string;
  linkUrl: string;
  backgroundColor: string;
  textColor: string;
  showIcon: boolean;
}

export interface CategoryTagsProps {
  tags: { label: string; link: string }[];
  variant: 'pills' | 'underline' | 'minimal';
  alignment: 'left' | 'center' | 'right';
  spacing: 'compact' | 'normal' | 'relaxed';
}

export interface RecipeListProps {
  layout: 'list' | 'grid';
  showImage: boolean;
  showExcerpt: boolean;
  showCategory: boolean;
  showDate: boolean;
  imagePosition: 'left' | 'top';
  excerptLength: number;
  itemsPerPage: number;
  recipes: {
    id: string;
    title: string;
    excerpt: string;
    image: string;
    category: string;
    date: string;
    link: string;
  }[];
}

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  variant: 'numbers' | 'prev-next' | 'load-more';
  showPageNumbers: boolean;
  maxVisiblePages: number;
}

export interface TwoColumnLayoutProps {
  leftWidth: number; // percentage (e.g., 70 for 70%)
  rightWidth: number; // percentage (e.g., 30 for 30%)
  gap: number; // in pixels
  leftContent: BlogComponent[];
  rightContent: BlogComponent[];
  reverseOnMobile: boolean;
}
