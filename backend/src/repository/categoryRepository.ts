import { and, eq, isNull, or } from "drizzle-orm";
import db, { DbOrTx } from "@/db";
import { categoriesTable } from "@/db/index";

type CategoryRow = typeof categoriesTable.$inferSelect;
type NewCategory = typeof categoriesTable.$inferInsert;

export const categoryRepository = {
    /** With a collection: the categories usable in it, its own and the global ones. */
    list: async (clientGuid: string, collectionId?: string | null): Promise<CategoryRow[]> => {
        return await db
            .select()
            .from(categoriesTable)
            .where(and(
                eq(categoriesTable.clientGuid, clientGuid),
                collectionId
                    ? or(eq(categoriesTable.collectionId, collectionId), isNull(categoriesTable.collectionId))
                    : undefined
            ))
            .orderBy(categoriesTable.name);
    },

    /** The collection's category with this slug, else the global one. */
    getUsableBySlug: async (
        slug: string,
        clientGuid: string,
        collectionId: string
    ): Promise<CategoryRow | undefined> => {
        return (
            (await categoryRepository.getBySlug(slug, clientGuid, collectionId)) ??
            (await categoryRepository.getBySlug(slug, clientGuid, null))
        );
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

    listChildren: async (parentId: string, clientGuid: string): Promise<CategoryRow[]> => {
        return await db
            .select()
            .from(categoriesTable)
            .where(and(eq(categoriesTable.clientGuid, clientGuid), eq(categoriesTable.parentId, parentId)))
            .orderBy(categoriesTable.name);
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
