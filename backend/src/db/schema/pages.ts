import {
    pgTable,
    uuid,
    varchar,
    jsonb,
    timestamp,
    pgEnum,
    uniqueIndex,
    index,
} from "drizzle-orm/pg-core";
import { tenantsTable } from "./tenants";
import { Component } from "@/src/types/page";
import { PAGE_STATUS } from "@/constants/pageStatus";

export const pageStatusEnum = pgEnum("pages_status", [
    PAGE_STATUS.DRAFT,
    PAGE_STATUS.PUBLISHED,
]);

export const pagesTable = pgTable(
    "pages",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        clientGuid: uuid("client_guid")
            .notNull()
            .references(() => tenantsTable.clientGuid),
        slug: varchar("slug", { length: 255 }).notNull(),
        title: varchar("title", { length: 255 }).notNull(),
        description: varchar("description", { length: 1024 }),
        content: jsonb("content").$type<Component[]>(),
        /** No longer used: the look is blog-wide (settings.design). Read only by the data migration. */
        theme: varchar("theme", { length: 64 }),
        status: pageStatusEnum("status").notNull().default(PAGE_STATUS.DRAFT),
        createdOn: timestamp("created_on").defaultNow().notNull(),
        editedOn: timestamp("edited_on"),
        publishedOn: timestamp("published_on"),
        category: varchar("category", { length: 255 }),
    },
    (table) => [
        index("pages_client_guid_idx").on(table.clientGuid),
        uniqueIndex("pages_slug_status_tenant_unique_idx").on(table.clientGuid, table.slug, table.status),
    ]
);
