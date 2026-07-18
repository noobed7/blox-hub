import { eq } from "drizzle-orm";
import db from "@/db";
import { settingsTable } from "@/db/index";

type SettingsRow = typeof settingsTable.$inferSelect;
type NewSettings = typeof settingsTable.$inferInsert;

export const settingsRepository = {
    getByClientGuid: async (clientGuid: string): Promise<SettingsRow | undefined> => {
        return await db.query.settingsTable.findFirst({
            where: eq(settingsTable.clientGuid, clientGuid),
        });
    },

    upsert: async (clientGuid: string, data: Partial<NewSettings>): Promise<SettingsRow> => {
        const now = new Date();

        const [result] = await db
            .insert(settingsTable)
            .values({ ...data, clientGuid, updatedAt: now })
            .onConflictDoUpdate({
                target: [settingsTable.clientGuid],
                set: { ...data, updatedAt: now },
            })
            .returning();

        return result;
    },
};
