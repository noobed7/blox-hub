import {
    boolean,
    jsonb,
    pgEnum,
    pgTable,
    timestamp,
    uniqueIndex,
    uuid,
    varchar,
} from "drizzle-orm/pg-core";
import { tenantsTable } from "./tenants";

export const DOMAIN_STATUS = {
    PENDING: "pending",
    VERIFIED: "verified",
} as const;

export type DomainStatus = (typeof DOMAIN_STATUS)[keyof typeof DOMAIN_STATUS];

export const domainStatusEnum = pgEnum("domain_status", [
    DOMAIN_STATUS.PENDING,
    DOMAIN_STATUS.VERIFIED,
]);

/** A single DNS challenge record returned by the Vercel Domains API. */
export type DomainVerificationRecord = {
    type: string;
    domain: string;
    value: string;
    reason: string;
};

export const tenantDomainsTable = pgTable(
    "tenant_domains",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        clientGuid: uuid("client_guid")
            .notNull()
            .references(() => tenantsTable.clientGuid),
        domain: varchar("domain", { length: 255 }).notNull(),
        isPrimary: boolean("is_primary").notNull().default(false),
        status: domainStatusEnum("status").notNull().default(DOMAIN_STATUS.PENDING),
        verification: jsonb("verification").$type<DomainVerificationRecord[]>(),
        verifiedAt: timestamp("verified_at"),
        createdAt: timestamp("created_at").defaultNow().notNull(),
    },
    (table) => [
        uniqueIndex("tenant_domains_domain_unique_idx").on(table.domain),
    ]
);
