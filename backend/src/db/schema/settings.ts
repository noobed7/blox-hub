import {
    boolean,
    integer,
    jsonb,
    pgTable,
    timestamp,
    uniqueIndex,
    uuid,
    varchar,
} from "drizzle-orm/pg-core";
import { tenantsTable } from "./tenants";
import type { Design } from "@/render/style";
import type { QuickAction } from "@/types/quickActions";

export const settingsTable = pgTable(
    "settings",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        clientGuid: uuid("client_guid")
            .notNull()
            .references(() => tenantsTable.clientGuid),
        siteTitle: varchar("site_title", { length: 255 }).notNull().default("My Blog"),
        // Name shown as the author of posts; null falls back to the site title.
        authorName: varchar("author_name", { length: 255 }),
        tagline: varchar("tagline", { length: 255 }).notNull().default("Just another blog"),
        siteIcon: varchar("site_icon", { length: 512 }),
        // Slug of the published page served at the site root ("/"). Null falls
        // back to the conventional "home" slug.
        homeSlug: varchar("home_slug", { length: 255 }),
        language: varchar("language", { length: 10 }).notNull().default("en"),
        dateFormat: varchar("date_format", { length: 64 }).notNull().default("MMMM d, yyyy"),
        timeFormat: varchar("time_format", { length: 64 }).notNull().default("HH:mm"),
        timezone: varchar("timezone", { length: 64 }).notNull().default("UTC"),
        updatedAt: timestamp("updated_at").defaultNow().notNull(),
        postsPerPage: integer("posts_per_page").notNull().default(10),
        emailOnComment: boolean("email_on_comment").notNull().default(true),
        emailOnSpam: boolean("email_on_spam").notNull().default(true),
        emailOnLike: boolean("email_on_like").notNull().default(false),
        requireApproval: boolean("require_approval").notNull().default(false),
        requirePreviousApproval: boolean("require_previous_approval").notNull().default(true),
        facebookUrl: varchar("facebook_url", { length: 512 }),
        instagramUrl: varchar("instagram_url", { length: 512 }),
        twitterUrl: varchar("twitter_url", { length: 512 }),
        youtubeUrl: varchar("youtube_url", { length: 512 }),
        metaDescription: varchar("meta_description", { length: 1024 }),
        keywords: varchar("keywords", { length: 512 }),
        // The blog's look: preset, colours, fonts and part styles. The column keeps its first name.
        design: jsonb("theme_overrides").$type<Design>(),
        // Style changes saved from the builder but not published yet; null when there are none.
        designDraft: jsonb("design_draft").$type<Design>(),
        // Home screen shortcuts in order; null means the standard ones.
        quickActions: jsonb("quick_actions").$type<QuickAction[]>(),
    },
    (table) => [
        uniqueIndex("settings_client_guid_unique_idx").on(table.clientGuid),
    ]
);
