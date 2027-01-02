import {
    AnyPgColumn,
    index,
    pgTable,
    timestamp,
    uniqueIndex,
    uuid,
    varchar,
} from "drizzle-orm/pg-core";
import { tenantsTable } from "./tenants";
import { collectionsTable } from "./collections";

/**
 * A managed taxonomy term. Scoped to a collection when `collectionId` is set,
 * or tenant-global when null.
 */
export const categoriesTable = pgTable(
    "categories",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        clientGuid: uuid("client_guid")
            .notNull()
            .references(() => tenantsTable.clientGuid),
        collectionId: uuid("collection_id").references(() => collectionsTable.id),
        /** Set on a subcategory. One level deep; deleting the parent makes it top level. */
        parentId: uuid("parent_id").references((): AnyPgColumn => categoriesTable.id, { onDelete: "set null" }),
        name: varchar("name", { length: 255 }).notNull(),
        slug: varchar("slug", { length: 255 }).notNull(),
        description: varchar("description", { length: 1024 }),
        image: varchar("image", { length: 1024 }),
        createdAt: timestamp("created_at").defaultNow().notNull(),
    },
    (table) => [
        index("categories_client_guid_idx").on(table.clientGuid),
        index("categories_parent_id_idx").on(table.parentId),
        uniqueIndex("categories_slug_unique_idx").on(
            table.clientGuid,
            table.collectionId,
            table.slug
        ),
    ]
);
