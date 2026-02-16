import {
    pgTable,
    uuid,
    varchar,
    jsonb,
    index,
    uniqueIndex,
    pgEnum,
} from "drizzle-orm/pg-core";
import { tenantsTable } from "./tenants";


export const postStatusEnum = pgEnum("post_status", [
    "draft",
    "published",
]);

export const postsTable = pgTable(
    "posts",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        clientGuid: uuid("client_guid")
            .notNull()
            .references(() => tenantsTable.clientGuid),
        slug: varchar("slug", { length: 255 }).notNull(),
        title: varchar("title", { length: 255 }).notNull(),
        content: jsonb("content"),
        status: postStatusEnum("status").notNull().default("draft"),
    },
    (table) => [
        index("posts_client_guid_idx").on(table.clientGuid),
        uniqueIndex("posts_slug_tenant_unique_idx").on(
            table.clientGuid,
            table.slug,
        ),
    ],
);
