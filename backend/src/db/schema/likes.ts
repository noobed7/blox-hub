import { pgTable, uuid, varchar, timestamp, uniqueIndex, index } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { tenantsTable } from "./tenants";
import { pagesTable } from "./pages";
import { collectionEntriesTable } from "./collectionEntries";

/**
 * Visitor "likes". A like targets either an entry or a static page. `voter` is
 * a hash of the anonymous browser id (cookie), so one browser counts once per
 * target without any login and the raw id is never stored.
 */
export const likesTable = pgTable(
    "likes",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        clientGuid: uuid("client_guid")
            .notNull()
            .references(() => tenantsTable.clientGuid),
        entryId: uuid("entry_id").references(() => collectionEntriesTable.id, { onDelete: "cascade" }),
        pageId: uuid("page_id").references(() => pagesTable.id, { onDelete: "cascade" }),
        voter: varchar("voter", { length: 64 }).notNull(),
        createdOn: timestamp("created_on").defaultNow().notNull(),
    },
    (table) => [
        uniqueIndex("likes_entry_voter_uq")
            .on(table.clientGuid, table.entryId, table.voter)
            .where(sql`${table.entryId} is not null`),
        uniqueIndex("likes_page_voter_uq")
            .on(table.clientGuid, table.pageId, table.voter)
            .where(sql`${table.entryId} is null`),
        index("likes_entry_id_idx").on(table.entryId),
        index("likes_page_id_idx").on(table.pageId),
    ]
);
