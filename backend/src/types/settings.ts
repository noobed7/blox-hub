import { z } from "zod";
import { BODY_WEIGHTS, FONT_KEYS, type ThemeOverrides } from "@/render/themes";

const webUrl = z
    .string()
    .max(512)
    .refine((v) => v === "" || /^https?:\/\//i.test(v), "Must be an http(s) URL")
    .nullable()
    .optional();

// Colours are injected into CSS, so only the "H S% L%" triplet the theme variables use is accepted.
const hslNumber = "\\d{1,3}(?:\\.\\d{1,2})?";
const hslTriplet = z
    .string()
    .regex(new RegExp(`^(${hslNumber}) (${hslNumber})% (${hslNumber})%$`), "Use the form 'H S% L%'")
    .refine((v) => {
        const [h, s, l] = v.split(" ").map((p) => parseFloat(p));
        return h <= 360 && s <= 100 && l <= 100;
    }, "Hue is 0-360, saturation and lightness 0-100");

const fontKey = z.enum(FONT_KEYS);
const bodyWeight = z.union(BODY_WEIGHTS.map((w) => z.literal(w)) as [z.ZodLiteral<number>, ...z.ZodLiteral<number>[]]);

/** Per-blog theme values; every value is optional and unknown keys are rejected. */
export const themeOverridesSchema = z
    .object({
        colors: z
            .object({
                primary: hslTriplet,
                secondary: hslTriplet,
                background: hslTriplet,
                text: hslTriplet,
                accent: hslTriplet,
            })
            .partial()
            .strict(),
        fonts: z
            .object({ heading: fontKey, body: fontKey, ui: fontKey, bodyWeight })
            .partial()
            .strict(),
    })
    .partial()
    .strict();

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
    themeOverrides: themeOverridesSchema.nullable().optional(),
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
    themeOverrides: ThemeOverrides | null;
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
    themeOverrides: ThemeOverrides | null;
};
