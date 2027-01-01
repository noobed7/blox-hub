import { and, eq } from "drizzle-orm";
import db, { DbOrTx } from "@/db";
import { collectionsTable } from "@/db/index";

type CollectionRow = typeof collectionsTable.$inferSelect;
type NewCollection = typeof collectionsTable.$inferInsert;

export const collectionRepository = {
    list: async (clientGuid: string): Promise<CollectionRow[]> => {
        return await db
            .select()
            .from(collectionsTable)
            .where(eq(collectionsTable.clientGuid, clientGuid))
            .orderBy(collectionsTable.name);
    },

    getById: async (id: string, clientGuid: string): Promise<CollectionRow | undefined> => {
        return await db.query.collectionsTable.findFirst({
            where: and(
                eq(collectionsTable.id, id),
                eq(collectionsTable.clientGuid, clientGuid)
            ),
        });
    },

    getBySlug: async (slug: string, clientGuid: string): Promise<CollectionRow | undefined> => {
        return await db.query.collectionsTable.findFirst({
            where: and(
                eq(collectionsTable.slug, slug),
                eq(collectionsTable.clientGuid, clientGuid)
            ),
        });
    },

    getByBasePath: async (
        basePath: string,
        clientGuid: string
    ): Promise<CollectionRow | undefined> => {
        return await db.query.collectionsTable.findFirst({
            where: and(
                eq(collectionsTable.basePath, basePath),
                eq(collectionsTable.clientGuid, clientGuid)
            ),
        });
    },

    create: async (data: NewCollection): Promise<CollectionRow | null> => {
        const [created] = await db
            .insert(collectionsTable)
            .values(data)
            .onConflictDoNothing()
            .returning();
        return created ?? null;
    },

    update: async (
        id: string,
        clientGuid: string,
        data: Partial<NewCollection>,
        tx?: DbOrTx
    ): Promise<CollectionRow | null> => {
        const client = tx ?? db;
        const [updated] = await client
            .update(collectionsTable)
            .set({ ...data, updatedAt: new Date() })
            .where(and(
                eq(collectionsTable.id, id),
                eq(collectionsTable.clientGuid, clientGuid)
            ))
            .returning();
        return updated ?? null;
    },

    delete: async (id: string, clientGuid: string): Promise<CollectionRow | null> => {
        const [deleted] = await db
            .delete(collectionsTable)
            .where(and(
                eq(collectionsTable.id, id),
                eq(collectionsTable.clientGuid, clientGuid)
            ))
            .returning();
        return deleted ?? null;
    },
};
