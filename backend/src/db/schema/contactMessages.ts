import { pgTable, uuid, varchar, text, boolean, timestamp, index } from "drizzle-orm/pg-core";
import { tenantsTable } from "./tenants";

/** Messages submitted through the public contact-form block. */
export const contactMessagesTable = pgTable(
    "contact_messages",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        clientGuid: uuid("client_guid")
            .notNull()
            .references(() => tenantsTable.clientGuid),
        name: varchar("name", { length: 255 }).notNull(),
        email: varchar("email", { length: 254 }).notNull(),
        subject: varchar("subject", { length: 255 }).notNull().default(""),
        message: text("message").notNull(),
        isRead: boolean("is_read").notNull().default(false),
        createdOn: timestamp("created_on").defaultNow().notNull(),
    },
    (table) => [
        index("contact_messages_client_guid_created_idx").on(table.clientGuid, table.createdOn),
    ]
);
