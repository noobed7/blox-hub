import { jsonb, pgTable, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";
import { tenantsTable } from "./tenants";

export const mediaTable = pgTable(
    "media",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        clientGuid: uuid("client_guid")
            .notNull()
            .references(() => tenantsTable.clientGuid),
        objectKey: varchar("object_key", { length: 512 }).notNull(),
        url: varchar("url", { length: 1024 }).notNull(),
        metadata: jsonb("metadata"),
    },
    (table) => {
        return {
            objectKeyIdx: uniqueIndex("media_object_key_idx").on(table.objectKey),
        };
    }
)