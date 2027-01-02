import { pgTable, uuid, varchar, timestamp, index, uniqueIndex } from "drizzle-orm/pg-core";
import { tenantsTable } from "./tenants";

/** Newsletter sign-ups. Stored only; no email is ever sent from here. */
export const subscribersTable = pgTable(
    "subscribers",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        clientGuid: uuid("client_guid")
            .notNull()
            .references(() => tenantsTable.clientGuid),
        // Always stored trimmed and lower-cased so duplicates are detected.
        email: varchar("email", { length: 254 }).notNull(),
        // Site language at sign-up time (e.g. "en", "bg").
        language: varchar("language", { length: 10 }),
        // Page path the form was submitted from, if provided.
        source: varchar("source", { length: 255 }),
        createdOn: timestamp("created_on").defaultNow().notNull(),
    },
    (table) => [
        uniqueIndex("subscribers_client_guid_email_uq").on(table.clientGuid, table.email),
        index("subscribers_client_guid_created_idx").on(table.clientGuid, table.createdOn),
    ]
);
