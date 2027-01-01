import { index, jsonb, pgTable, timestamp, uuid, varchar } from "drizzle-orm/pg-core";
import { tenantsTable } from "./tenants";

/**
 * A reusable page block. Pages reference it with `sharedId` on a component, so
 * editing the block here changes every page and template that uses it.
 */
export const sharedBlocksTable = pgTable(
    "shared_blocks",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        clientGuid: uuid("client_guid")
            .notNull()
            .references(() => tenantsTable.clientGuid),
        name: varchar("name", { length: 255 }).notNull(),
        type: varchar("type", { length: 64 }).notNull(),
        props: jsonb("props").$type<Record<string, unknown>>().notNull(),
        createdAt: timestamp("created_at").defaultNow().notNull(),
        updatedAt: timestamp("updated_at").defaultNow().notNull(),
    },
    (table) => [index("shared_blocks_client_guid_idx").on(table.clientGuid)]
);
