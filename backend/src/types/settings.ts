import { z } from "zod";
import {
    BLOCK_PARTS, BLOG_PARTS, BODY_WEIGHTS, COLOR_KEYS, FONT_KEYS, blockParts, isHslTriplet, stylesError, themes,
    type BlockPart, type Design,
} from "@/render/style";

const webUrl = z
    .string()
    .max(512)
    .refine((v) => v === "" || /^https?:\/\//i.test(v), "Must be an http(s) URL")
    .nullable()
    .optional();

// Colours are injected into CSS, so only the "H S% L%" triplet the theme variables use is accepted.
const hslTriplet = z.string().refine(isHslTriplet, "Use the form 'H S% L%' (hue 0-360, saturation and lightness 0-100)");

const fontKey = z.enum(FONT_KEYS);
const bodyWeight = z.union(BODY_WEIGHTS.map((w) => z.literal(w)) as [z.ZodLiteral<number>, ...z.ZodLiteral<number>[]]);

const styles = (parts: BlockPart[]) =>
    z.record(z.string(), z.unknown()).superRefine((value, ctx) => {
        const message = stylesError(parts, value);
        if (message) ctx.addIssue({ code: "custom", message });
    });

/** The blog's look; every value is optional and unknown keys are rejected. */
export const designSchema = z
    .object({
        preset: z.enum(themes.map((t) => t.id) as [string, ...string[]]),
        colors: z.object(Object.fromEntries(COLOR_KEYS.map((k) => [k, hslTriplet]))).partial().strict(),
        fonts: z
            .object({ heading: fontKey, body: fontKey, ui: fontKey, bodyWeight })
            .partial()
            .strict(),
        /** Styles for a named part wherever it appears. */
        parts: styles(BLOG_PARTS),
        /** Styles for every block of one type. */
        types: z.record(z.string(), z.unknown()).superRefine((value, ctx) => {
            for (const [type, typeStyles] of Object.entries(value)) {
                const message = Object.prototype.hasOwnProperty.call(BLOCK_PARTS, type)
                    ? stylesError(blockParts(type), typeStyles)
                    : "unknown block type";
                if (message) ctx.addIssue({ code: "custom", message: `${type}: ${message}` });
            }
        }),
    })
    .partial()
    .strict() as z.ZodType<Design>;

export const updateSettingsSchema = z.object({
    siteTitle: z.string().min(1).max(255),
    tagline: z.string().max(255),
    authorName: z.string().max(255).nullable().optional(),
    siteIcon: z.string().max(512).nullable().optional(),
    homeSlug: z.string().max(255).nullable().optional(),
    language: z.string().min(1).max(10),
    timezone: z.string().min(1).max(64),
    postsPerPage: z.number().int().min(1).max(100),
    emailOnComment: z.boolean(),
    emailOnSpam: z.boolean(),
    emailOnLike: z.boolean(),
    requireApproval: z.boolean(),
    requirePreviousApproval: z.boolean(),
    dateFormat: z.string().min(1).max(64),
    timeFormat: z.string().min(1).max(64),
    facebookUrl: webUrl,
    instagramUrl: webUrl,
    twitterUrl: webUrl,
    youtubeUrl: webUrl,
    metaDescription: z.string().max(1024).nullable().optional(),
    keywords: z.string().max(512).nullable().optional(),
    design: designSchema.nullable().optional(),
    /** The design the editor started from (pending if any, else live). Not stored. */
    designBase: designSchema.nullable().optional(),
}).partial();

export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;

export type SettingsResponse = {
    siteTitle: string;
    tagline: string;
    authorName: string | null;
    siteIcon: string | null;
    homeSlug: string | null;
    language: string;
    timezone: string;
    postsPerPage: number;
    emailOnComment: boolean;
    emailOnSpam: boolean;
    emailOnLike: boolean;
    requireApproval: boolean;
    requirePreviousApproval: boolean;
    dateFormat: string;
    timeFormat: string;
    facebookUrl: string | null;
    instagramUrl: string | null;
    twitterUrl: string | null;
    youtubeUrl: string | null;
    metaDescription: string | null;
    keywords: string | null;
    design: Design | null;
    /** Unpublished style changes from the builder; null when there are none. Admin only. */
    designDraft: Design | null;
};

export type PublicSettingsResponse = {
    siteTitle: string;
    tagline: string;
    authorName: string | null;
    siteIcon: string | null;
    homeSlug: string | null;
    language: string;
    timezone: string;
    postsPerPage: number;
    dateFormat: string;
    timeFormat: string;
    facebookUrl: string | null;
    instagramUrl: string | null;
    twitterUrl: string | null;
    youtubeUrl: string | null;
    metaDescription: string | null;
    keywords: string | null;
    design: Design | null;
};
