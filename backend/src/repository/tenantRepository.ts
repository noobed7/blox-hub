import db from "@/db";
import { tenantsTable } from "@/db/schema";
import { eq } from "drizzle-orm";

export const tenantRepository = {
    getTenantByEmail: async (email: string): Promise<typeof tenantsTable.$inferSelect | undefined> => {
        return await db.query.tenantsTable.findFirst({
            where: eq(tenantsTable.adminEmail, email)
        });
    }
}