import { pgTable, timestamp, uuid, varchar } from "drizzle-orm/pg-core";

export const tenantsTable = pgTable("tenant_metadata", {
    clientGuid: uuid("client_guid").defaultRandom().primaryKey(),
    adminEmail: varchar("admin_email", { length: 255 }).notNull().unique(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    trialEnd: timestamp("trial_end"),
    status: varchar("status", { length: 20 }).notNull().default("active"),
});