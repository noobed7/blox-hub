import z from "zod";
import { PAGE_STATUS } from "@/constants/pageStatus";

const componentTypeValues = [
    'header', 'hero', 'navigation', 'text-block', 'image-block', 'image-gallery', 'category-cards',
    'blog-list', 'recipe-card', 'recipe-grid', 'popular-recipes', 'sidebar', 'newsletter', 'contact-form', 'footer',
    'spacer', 'divider', 'author-bio', 'search-bar', 'social-links', 'comments-section', 'announcement-bar',
    'category-tags', 'recipe-list', 'pagination', 'two-column-layout',
    'post-meta', 'page-header', 'ingredients-list',
] as const;

export const componentTypeSchema = z.enum(componentTypeValues);
export type ComponentType = z.infer<typeof componentTypeSchema>;

export interface Component {
    id: string;
    type: ComponentType;
    props: Record<string, unknown>;
    order: number;
}

const baseFields = {
    id: z.string().min(1),
    props: z.record(z.string(), z.unknown()),
    order: z.number().int().nonnegative(),
};

const standardComponent = z.object({
    ...baseFields,
    type: componentTypeSchema.exclude(['two-column-layout']),
});

const twoColumnComponent = z.object({
    ...baseFields,
    type: z.literal('two-column-layout'),
    props: z.object({
        leftWidth: z.number().min(10).max(90),
        rightWidth: z.number().min(10).max(90),
        gap: z.number().min(0).max(200),
        leftContent: z.array(z.lazy(() => componentSchema)),
        rightContent: z.array(z.lazy(() => componentSchema)),
        reverseOnMobile: z.boolean(),
    }).passthrough(),
});

export const componentSchema: z.ZodType<Component> = z.union([
    twoColumnComponent,
    standardComponent,
]) as z.ZodType<Component>;

export const createPageSchema = z.object({
    title: z.string().min(1).max(255),
    description: z.string().max(1024).optional(),
    category: z.string().max(255).optional(),
    content: z.array(componentSchema),
    theme: z.string().max(64).optional(),
    status: z.enum([PAGE_STATUS.DRAFT, PAGE_STATUS.PUBLISHED]).default(PAGE_STATUS.DRAFT),
});

export const updatePageSchema = z.object({
    title: z.string().min(1).max(255),
    description: z.string().max(1024).optional(),
    category: z.string().max(255).optional(),
    content: z.array(componentSchema),
    theme: z.string().max(64).optional(),
    status: z.enum([PAGE_STATUS.DRAFT, PAGE_STATUS.PUBLISHED]),
});

export type CreatePageInput = z.infer<typeof createPageSchema>;
export type UpdatePageInput = z.infer<typeof updatePageSchema>;

export type PublicPageDetail = {
    id: string;
    slug: string;
    title: string;
    description: string | null;
    content: Component[] | null;
    theme: string | null;
    publishedOn: Date | null;
};

export type PublicPageSummary = {
    id: string;
    slug: string;
    title: string;
    description: string | null;
    publishedOn: Date | null;
};
