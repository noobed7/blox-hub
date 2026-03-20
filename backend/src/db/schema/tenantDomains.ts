import {
    boolean,
    pgTable,
    timestamp,
    uniqueIndex,
    uuid,
    varchar,
} from "drizzle-orm/pg-core";
import { tenantsTable } from "./tenants";


export const tenantDomainsTable = pgTable(
    "tenant_domains",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        clientGuid: uuid("client_guid")
            .notNull()
            .references(() => tenantsTable.clientGuid),
        domain: varchar("domain", { length: 255 }).notNull(),
        isPrimary: boolean("is_primary").notNull().default(false),
        createdAt: timestamp("created_at").defaultNow().notNull()
    },
    (table) => [
        uniqueIndex("tenant_domains_domain_unique_idx").on(table.domain),
    ]
);