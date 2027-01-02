import { jsonb, pgTable, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";
import { tenantsTable } from "./tenants";
import type { MediaMetadata } from "@/types/media";

export const mediaTable = pgTable(
    "media",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        clientGuid: uuid("client_guid")
            .notNull()
            .references(() => tenantsTable.clientGuid),
        objectKey: varchar("object_key", { length: 512 }).notNull(),
        url: varchar("url", { length: 1024 }).notNull(),
        metadata: jsonb("metadata").$type<MediaMetadata>().notNull(),
        createdAt: timestamp("created_at").defaultNow().notNull(),
    },
    (table) => [
        uniqueIndex("media_object_key_idx").on(table.objectKey),
    ]

)