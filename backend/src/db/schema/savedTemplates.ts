import { index, jsonb, pgTable, timestamp, uuid, varchar } from "drizzle-orm/pg-core";
import { tenantsTable } from "./tenants";
import type { Component } from "../../types/page";

/** A page layout the owner saved to start further pages from. */
export const savedTemplatesTable = pgTable(
    "saved_templates",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        clientGuid: uuid("client_guid")
            .notNull()
            .references(() => tenantsTable.clientGuid),
        name: varchar("name", { length: 255 }).notNull(),
        description: varchar("description", { length: 1024 }),
        components: jsonb("components").$type<Component[]>().notNull(),
        createdAt: timestamp("created_at").defaultNow().notNull(),
        updatedAt: timestamp("updated_at").defaultNow().notNull(),
    },
    (table) => [index("saved_templates_client_guid_idx").on(table.clientGuid)]
);
