import {
    pgTable,
    uuid,
    varchar,
    jsonb,
    timestamp,
    index,
    uniqueIndex,
    pgEnum,
} from "drizzle-orm/pg-core";
import { tenantsTable } from "./tenants";
import { Component } from "@/src/types/page";


export const pageStatusEnum = pgEnum("pages_status", [
    "draft",
    "published",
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
        status: pageStatusEnum("status").notNull().default("draft"),
        createdOn: timestamp("created_on").defaultNow().notNull(),
        editedOn: timestamp("edited_on"),
        publishedOn: timestamp("published_on"),
    },
    (table) => [
        index("pages_client_guid_idx").on(table.clientGuid),
        uniqueIndex("pages_slug_tenant_unique_idx").on(
            table.clientGuid,
            table.slug,
        ),
    ],
);
