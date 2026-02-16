import {
    pgTable,
    uuid,
    varchar,
    timestamp,
    pgEnum,
} from "drizzle-orm/pg-core";


export const tenantStatusEnum = pgEnum("tenant_status", [
    "active",
    "disabled",
]);

export const tenantsTable = pgTable("tenant_metadata", {
    clientGuid: uuid("client_guid").defaultRandom().primaryKey(),
    adminEmail: varchar("admin_email", { length: 255 })
        .notNull()
        .unique(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    trialEnd: timestamp("trial_end"),
    status: tenantStatusEnum("status").notNull().default("active"),
});
