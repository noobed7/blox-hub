import { and, desc, eq } from "drizzle-orm";
import db, { DbOrTx } from "@/db";
import { savedTemplatesTable } from "@/db/index";

type TemplateRow = typeof savedTemplatesTable.$inferSelect;
type TemplateData = Pick<TemplateRow, "name" | "description" | "components">;

const owned = (id: string, clientGuid: string) =>
    and(eq(savedTemplatesTable.id, id), eq(savedTemplatesTable.clientGuid, clientGuid));

export const savedTemplateRepository = {
    list: async (clientGuid: string, tx?: DbOrTx): Promise<TemplateRow[]> =>
        await (tx ?? db)
            .select()
            .from(savedTemplatesTable)
            .where(eq(savedTemplatesTable.clientGuid, clientGuid))
            .orderBy(desc(savedTemplatesTable.updatedAt)),

    insert: async (data: TemplateData & { clientGuid: string }): Promise<TemplateRow> => {
        const [row] = await db.insert(savedTemplatesTable).values(data).returning();
        return row;
    },

    update: async (
        id: string,
        clientGuid: string,
        data: Partial<TemplateData>,
        tx?: DbOrTx
    ): Promise<TemplateRow | null> => {
        const [row] = await (tx ?? db)
            .update(savedTemplatesTable)
            .set({ ...data, updatedAt: new Date() })
            .where(owned(id, clientGuid))
            .returning();
        return row ?? null;
    },

    delete: async (id: string, clientGuid: string): Promise<boolean> =>
        (await db.delete(savedTemplatesTable).where(owned(id, clientGuid)).returning()).length > 0,
};
