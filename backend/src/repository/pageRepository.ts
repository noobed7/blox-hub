import { and, eq } from "drizzle-orm";
import db from "@/db";
import { pagesTable } from "@/db/index";

type PageRow = typeof pagesTable.$inferSelect;
type NewPage = typeof pagesTable.$inferInsert;

export const pageRepository = {
    getBySlug: async (slug: string, clientGuid: string): Promise<PageRow | undefined> => {
        return await db.query.pagesTable.findFirst({
            where: and(
                eq(pagesTable.clientGuid, clientGuid),
                eq(pagesTable.slug, slug)
            ),
        });
    },

    getById: async (id: string, clientGuid: string): Promise<PageRow | undefined> => {
        return await db.query.pagesTable.findFirst({
            where: and(
                eq(pagesTable.clientGuid, clientGuid),
                eq(pagesTable.id, id)
            ),
        });
    },

    list: async (clientGuid: string): Promise<PageRow[]> => {
        return await db.select()
            .from(pagesTable)
            .where(
                eq(pagesTable.clientGuid, clientGuid)
            );
    },

    create: async (page: NewPage): Promise<PageRow> => {
        const [created] = await db.insert(pagesTable)
            .values(page)
            .returning();
        return created;
    },

    update: async (id: string, clientGuid: string, data: Partial<NewPage>): Promise<PageRow | null> => {
        const [updated] = await db
            .update(pagesTable)
            .set(data)
            .where(and(
                eq(pagesTable.clientGuid, clientGuid),
                eq(pagesTable.id, id)
            ))
            .returning();
        return updated ?? null;
    },

    delete: async (id: string, clientGuid: string): Promise<PageRow | null> => {
        const [deleted] = await db
            .delete(pagesTable)
            .where(and(
                eq(pagesTable.clientGuid, clientGuid),
                eq(pagesTable.id, id)
            ))
            .returning();
        return deleted ?? null;
    },
}