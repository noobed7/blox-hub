import { eq } from "drizzle-orm";
import db, { DbOrTx } from "@/db";
import { settingsTable } from "@/db/index";

type SettingsRow = typeof settingsTable.$inferSelect;
type NewSettings = typeof settingsTable.$inferInsert;

export const settingsRepository = {
    getByClientGuid: async (clientGuid: string, tx?: DbOrTx): Promise<SettingsRow | undefined> => {
        return await (tx ?? db).query.settingsTable.findFirst({
            where: eq(settingsTable.clientGuid, clientGuid),
        });
    },

    /** The tenant's row, created if missing and locked until the transaction ends. */
    lockByClientGuid: async (clientGuid: string, tx: DbOrTx): Promise<SettingsRow> => {
        await tx.insert(settingsTable).values({ clientGuid }).onConflictDoNothing({ target: [settingsTable.clientGuid] });
        const [row] = await tx.select().from(settingsTable).where(eq(settingsTable.clientGuid, clientGuid)).for("update");
        return row;
    },

    upsert: async (clientGuid: string, data: Partial<NewSettings>, tx?: DbOrTx): Promise<SettingsRow> => {
        const now = new Date();

        const [result] = await (tx ?? db)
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
