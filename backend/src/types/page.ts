import z from "zod";
import { PAGE_STATUS } from "@/constants/pageStatus";
import { SAFE_ID, blockParts, stylesError } from "@/render/style";
import { designSchema } from "@/types/settings";

const componentTypeValues = [
    'header', 'hero', 'navigation', 'text-block', 'image-block', 'image-gallery', 'category-cards',
    'recipe-grid', 'popular-recipes', 'sidebar', 'newsletter', 'contact-form', 'footer',
    'spacer', 'divider', 'author-bio', 'search-bar', 'social-links', 'comments-section', 'announcement-bar',
    'category-tags', 'recipe-list', 'pagination', 'two-column-layout',
    'post-meta', 'page-header', 'ingredients-list', 'recipe-details',
    'share-buttons', 'like-button',
] as const;

export const componentTypeSchema = z.enum(componentTypeValues);
export type ComponentType = z.infer<typeof componentTypeSchema>;

export interface Component {
    id: string;
    type: ComponentType;
    props: Record<string, unknown>;
    order: number;
    /** Set when this block is linked to a shared block; props are then a snapshot. */
    sharedId?: string;
}

const baseFields = {
    // Ids appear in CSS selectors.
    id: z.string().regex(SAFE_ID),
    props: z.record(z.string(), z.unknown()),
    order: z.number().int().nonnegative(),
    // Must be declared: z.object strips unknown keys, which would silently unlink shared blocks.
    sharedId: z.string().uuid().optional(),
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

export const componentSchema: z.ZodType<Component> = z
    .union([twoColumnComponent, standardComponent])
    .superRefine((c, ctx) => {
        const message = stylesError(blockParts(c.type), (c.props as Record<string, unknown>).styles);
        if (message) ctx.addIssue({ code: "custom", path: ["props", "styles"], message });
    }) as unknown as z.ZodType<Component>;

/** A shared block edited from the page builder, saved together with the page. */
export const sharedUpdateSchema = z.object({
    id: z.string().uuid(),
    props: z.record(z.string(), z.unknown()),
    /** The shared block's updatedAt as the editor loaded it; a mismatch means someone changed it since. */
    baseUpdatedAt: z.string().min(1),
});
export type SharedUpdateInput = z.infer<typeof sharedUpdateSchema>;

/** Blog-wide changes travelling with a page save: private until published. */
const pendingFields = {
    /** Shared blocks the user changed. */
    sharedUpdates: z.array(sharedUpdateSchema).max(50).optional(),
    /** The user's change to the blog design, and the design it was made on. */
    designUpdate: z.object({ design: designSchema, base: designSchema }).optional(),
    /** On publish: the unpublished changes the user saw (design, shared block versions), to be made live too. */
    publishPending: z.object({
        design: designSchema.optional(),
        shared: z.record(z.string(), z.string().min(1)).optional(),
    }).optional(),
};

export const createPageSchema = z.object({
    title: z.string().min(1).max(255),
    description: z.string().max(1024).optional(),
    category: z.string().max(255).optional(),
    content: z.array(componentSchema),
    status: z.enum([PAGE_STATUS.DRAFT, PAGE_STATUS.PUBLISHED]).default(PAGE_STATUS.DRAFT),
    ...pendingFields,
});

export const updatePageSchema = z.object({
    title: z.string().min(1).max(255),
    description: z.string().max(1024).optional(),
    category: z.string().max(255).optional(),
    content: z.array(componentSchema),
    status: z.enum([PAGE_STATUS.DRAFT, PAGE_STATUS.PUBLISHED]),
    ...pendingFields,
});

export type CreatePageInput = z.infer<typeof createPageSchema>;
export type UpdatePageInput = z.infer<typeof updatePageSchema>;

export type PublicPageDetail = {
    id: string;
    slug: string;
    title: string;
    description: string | null;
    content: Component[] | null;
    publishedOn: Date | null;
};

export type PublicPageSummary = {
    id: string;
    slug: string;
    title: string;
    description: string | null;
    publishedOn: Date | null;
};
