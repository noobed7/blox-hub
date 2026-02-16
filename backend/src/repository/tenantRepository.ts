import db from "@/db";
import { tenantsTable } from "@/db/schema";
import { tenantsTable } from "@/src/db/index";
import { eq } from "drizzle-orm";

export const tenantRepository = {
    getByEmail: async (email: string): Promise<typeof tenantsTable.$inferSelect | undefined> => {
        return await db.query.tenantsTable.findFirst({
            where: eq(tenantsTable.adminEmail, email)
        });
    }
}