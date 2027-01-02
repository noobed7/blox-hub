import {
    index,
    jsonb,
    pgEnum,
    pgTable,
    timestamp,
    uniqueIndex,
    uuid,
    varchar,
} from "drizzle-orm/pg-core";
import { tenantsTable } from "./tenants";
import { collectionsTable } from "./collections";
import { ENTRY_STATUS } from "@/constants/entryStatus";

export const entryStatusEnum = pgEnum("entry_status", [
    ENTRY_STATUS.DRAFT,
    ENTRY_STATUS.PUBLISHED,
]);

/** A single record belonging to a collection. `data` holds the field values. */
export const collectionEntriesTable = pgTable(
    "collection_entries",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        clientGuid: uuid("client_guid")
            .notNull()
            .references(() => tenantsTable.clientGuid),
        collectionId: uuid("collection_id")
            .notNull()
            .references(() => collectionsTable.id),
        slug: varchar("slug", { length: 255 }).notNull(),
        title: varchar("title", { length: 255 }).notNull(),
        excerpt: varchar("excerpt", { length: 1024 }),
        status: entryStatusEnum("status").notNull().default(ENTRY_STATUS.DRAFT),
        data: jsonb("data").$type<Record<string, unknown>>().notNull().default({}),
        publishedOn: timestamp("published_on"),
        createdOn: timestamp("created_on").defaultNow().notNull(),
        editedOn: timestamp("edited_on"),
    },
    (table) => [
        index("collection_entries_client_guid_idx").on(table.clientGuid),
        index("collection_entries_collection_status_idx").on(
            table.collectionId,
            table.status
        ),
        uniqueIndex("collection_entries_slug_unique_idx").on(
            table.clientGuid,
            table.collectionId,
            table.slug
        ),
    ]
);
