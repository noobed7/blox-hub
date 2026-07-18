import type { SettingsResponse } from "@/types/settings";

export const DEFAULT_SETTINGS: SettingsResponse = {
    siteTitle: "My Blog",
    tagline: "Just another blog",
    siteIcon: null,
    homeSlug: null,
    language: "en",
    timezone: "UTC",
    postsPerPage: 10,
    emailOnComment: true,
    emailOnSpam: true,
    emailOnLike: false,
    requireApproval: false,
    requirePreviousApproval: true,
    dateFormat: "MMMM d, yyyy",
    timeFormat: "HH:mm",
    facebookUrl: null,
    instagramUrl: null,
    twitterUrl: null,
    youtubeUrl: null,
    metaDescription: null,
    keywords: null,
};
