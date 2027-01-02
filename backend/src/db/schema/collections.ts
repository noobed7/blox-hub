import {
    boolean,
    jsonb,
    pgTable,
    timestamp,
    uniqueIndex,
    uuid,
    varchar,
} from "drizzle-orm/pg-core";
import { tenantsTable } from "./tenants";
import { pagesTable } from "./pages";
import type { CollectionField } from "@/src/types/collection";

/**
 * A user-defined content type (WordPress-style custom post type). Its `fields`
 * describe the entry editor form, and the template page ids point at the pages
 * used to render a single entry and the archive listing.
 */
export const collectionsTable = pgTable(
    "collections",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        clientGuid: uuid("client_guid")
            .notNull()
            .references(() => tenantsTable.clientGuid),
        name: varchar("name", { length: 255 }).notNull(),
        namePlural: varchar("name_plural", { length: 255 }).notNull(),
        slug: varchar("slug", { length: 255 }).notNull(),
        basePath: varchar("base_path", { length: 255 }).notNull(),
        categoryBasePath: varchar("category_base_path", { length: 255 })
            .notNull()
            .default("category"),
        hasCategories: boolean("has_categories").notNull().default(true),
        fields: jsonb("fields").$type<CollectionField[]>().notNull().default([]),
        singleTemplatePageId: uuid("single_template_page_id").references(
            () => pagesTable.id
        ),
        archiveTemplatePageId: uuid("archive_template_page_id").references(
            () => pagesTable.id
        ),
        createdAt: timestamp("created_at").defaultNow().notNull(),
        updatedAt: timestamp("updated_at").defaultNow().notNull(),
    },
    (table) => [
        uniqueIndex("collections_slug_tenant_unique_idx").on(
            table.clientGuid,
            table.slug
        ),
        uniqueIndex("collections_base_path_tenant_unique_idx").on(
            table.clientGuid,
            table.basePath
        ),
    ]
);
