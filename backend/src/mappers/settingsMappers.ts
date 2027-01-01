import { themeOverridesSchema, type SettingsResponse, type PublicSettingsResponse } from "@/types/settings";
import type { ThemeOverrides } from "@/render/themes";

type SettingsRow = {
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
    themeOverrides?: ThemeOverrides | null;
};

/** Stored values reach CSS, so anything that no longer validates is dropped rather than rendered. */
const safeOverrides = (value: unknown): ThemeOverrides | null => {
    const parsed = themeOverridesSchema.safeParse(value ?? {});
    return parsed.success && value ? parsed.data : null;
};

export const toSettingsResponse = (settings: SettingsRow): SettingsResponse => ({
    siteTitle: settings.siteTitle,
    tagline: settings.tagline,
    authorName: settings.authorName,
    siteIcon: settings.siteIcon,
    homeSlug: settings.homeSlug,
    language: settings.language,
    timezone: settings.timezone,
    postsPerPage: settings.postsPerPage,
    emailOnComment: settings.emailOnComment,
    emailOnSpam: settings.emailOnSpam,
    emailOnLike: settings.emailOnLike,
    requireApproval: settings.requireApproval,
    requirePreviousApproval: settings.requirePreviousApproval,
    dateFormat: settings.dateFormat,
    timeFormat: settings.timeFormat,
    facebookUrl: settings.facebookUrl,
    instagramUrl: settings.instagramUrl,
    twitterUrl: settings.twitterUrl,
    youtubeUrl: settings.youtubeUrl,
    metaDescription: settings.metaDescription,
    keywords: settings.keywords,
    themeOverrides: safeOverrides(settings.themeOverrides),
});

export const toPublicSettingsResponse = (settings: SettingsRow): PublicSettingsResponse => ({
    siteTitle: settings.siteTitle,
    tagline: settings.tagline,
    authorName: settings.authorName,
    siteIcon: settings.siteIcon,
    homeSlug: settings.homeSlug,
    language: settings.language,
    timezone: settings.timezone,
    postsPerPage: settings.postsPerPage,
    dateFormat: settings.dateFormat,
    timeFormat: settings.timeFormat,
    facebookUrl: settings.facebookUrl,
    instagramUrl: settings.instagramUrl,
    twitterUrl: settings.twitterUrl,
    youtubeUrl: settings.youtubeUrl,
    metaDescription: settings.metaDescription,
    keywords: settings.keywords,
    themeOverrides: safeOverrides(settings.themeOverrides),
});
