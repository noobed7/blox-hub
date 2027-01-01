import { and, eq } from "drizzle-orm";
import db from "@/db";
import { DOMAIN_STATUS } from "@/db/schema/tenantDomains";
import { tenantDomainsTable } from "@/db/index";

type NewDomain = typeof tenantDomainsTable.$inferInsert;

export const domainRepository = {
    list: async (clientGuid: string) => {
        return await db.select()
            .from(tenantDomainsTable)
            .where(eq(tenantDomainsTable.clientGuid, clientGuid));
    },
    getClientGuidByDomain: async (domain: string): Promise<string | null> => {
        const [row] = await db
            .select({ clientGuid: tenantDomainsTable.clientGuid })
            .from(tenantDomainsTable)
            .where(
                // In production only verified domains may serve a tenant's content.
                process.env.NODE_ENV === "production"
                    ? and(
                          eq(tenantDomainsTable.domain, domain),
                          eq(tenantDomainsTable.status, DOMAIN_STATUS.VERIFIED)
                      )
                    : eq(tenantDomainsTable.domain, domain)
            )
            .limit(1);

        return row?.clientGuid ?? null;
    },

    getById: async (id: string, clientGuid: string) => {
        return await db.query.tenantDomainsTable.findFirst({
            where: and(
                eq(tenantDomainsTable.id, id),
                eq(tenantDomainsTable.clientGuid, clientGuid)
            ),
        });
    },

    getByDomain: async (domain: string) => {
        return await db.query.tenantDomainsTable.findFirst({
            where: eq(tenantDomainsTable.domain, domain),
        });
    },

    create: async (domain: NewDomain) => {
        const [created] = await db.insert(tenantDomainsTable)
            .values(domain)
            .onConflictDoNothing({
                target: [tenantDomainsTable.domain],
            })
            .returning();
        return created ?? null;
    },

    update: async (id: string, clientGuid: string, data: Partial<NewDomain>) => {
        const [updated] = await db
            .update(tenantDomainsTable)
            .set(data)
            .where(and(
                eq(tenantDomainsTable.id, id),
                eq(tenantDomainsTable.clientGuid, clientGuid)
            ))
            .returning();
        return updated ?? null;
    },

    delete: async (id: string, clientGuid: string) => {
        const [deleted] = await db
            .delete(tenantDomainsTable)
            .where(and(
                eq(tenantDomainsTable.id, id),
                eq(tenantDomainsTable.clientGuid, clientGuid)
            ))
            .returning();
        return deleted ?? null;
    },
};
