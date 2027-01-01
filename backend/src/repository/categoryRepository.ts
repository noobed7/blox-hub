import { and, eq, isNull } from "drizzle-orm";
import db, { DbOrTx } from "@/db";
import { categoriesTable } from "@/db/index";

type CategoryRow = typeof categoriesTable.$inferSelect;
type NewCategory = typeof categoriesTable.$inferInsert;

export const categoryRepository = {
    list: async (clientGuid: string, collectionId?: string | null): Promise<CategoryRow[]> => {
        const conditions = [eq(categoriesTable.clientGuid, clientGuid)];
        if (collectionId) {
            conditions.push(eq(categoriesTable.collectionId, collectionId));
        }
        return await db
            .select()
            .from(categoriesTable)
            .where(and(...conditions))
            .orderBy(categoriesTable.name);
    },

    getById: async (id: string, clientGuid: string): Promise<CategoryRow | undefined> => {
        return await db.query.categoriesTable.findFirst({
            where: and(
                eq(categoriesTable.id, id),
                eq(categoriesTable.clientGuid, clientGuid)
            ),
        });
    },

    getBySlug: async (
        slug: string,
        clientGuid: string,
        collectionId?: string | null
    ): Promise<CategoryRow | undefined> => {
        return await db.query.categoriesTable.findFirst({
            where: and(
                eq(categoriesTable.slug, slug),
                eq(categoriesTable.clientGuid, clientGuid),
                collectionId
                    ? eq(categoriesTable.collectionId, collectionId)
                    : isNull(categoriesTable.collectionId)
            ),
        });
    },

    getByIds: async (ids: string[], clientGuid: string): Promise<CategoryRow[]> => {
        if (!ids.length) return [];
        const rows = await db
            .select()
            .from(categoriesTable)
            .where(eq(categoriesTable.clientGuid, clientGuid));
        return rows.filter((r) => ids.includes(r.id));
    },

    create: async (data: NewCategory): Promise<CategoryRow> => {
        const [created] = await db.insert(categoriesTable).values(data).returning();
        return created;
    },

    update: async (
        id: string,
        clientGuid: string,
        data: Partial<NewCategory>,
        tx?: DbOrTx
    ): Promise<CategoryRow | null> => {
        const client = tx ?? db;
        const [updated] = await client
            .update(categoriesTable)
            .set(data)
            .where(and(
                eq(categoriesTable.id, id),
                eq(categoriesTable.clientGuid, clientGuid)
            ))
            .returning();
        return updated ?? null;
    },

    delete: async (id: string, clientGuid: string): Promise<CategoryRow | null> => {
        const [deleted] = await db
            .delete(categoriesTable)
            .where(and(
                eq(categoriesTable.id, id),
                eq(categoriesTable.clientGuid, clientGuid)
            ))
            .returning();
        return deleted ?? null;
    },
};
