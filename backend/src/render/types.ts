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
    | 'share-buttons'
    | 'like-button'
    | 'page-header'
    | 'ingredients-list'
    | 'recipe-details';

export interface BlogComponent {
    id: string;
    type: ComponentType;
    props: Record<string, unknown>;
    order: number;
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
