import { and, count, desc, eq, ilike } from "drizzle-orm";
import db, { DbOrTx } from "@/db";
import { subscribersTable } from "@/db/index";

type SubscriberRow = typeof subscribersTable.$inferSelect;
type NewSubscriber = typeof subscribersTable.$inferInsert;

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

export const subscriberRepository = {
    /** Inserts unless (client, email) already exists. Never throws on duplicates. */
    insertIgnoreDuplicate: async (subscriber: NewSubscriber, tx?: DbOrTx): Promise<void> => {
        const client = tx ?? db;
        await client.insert(subscribersTable).values(subscriber).onConflictDoNothing();
    },

    list: async (
        clientGuid: string,
        limit: number,
        offset: number,
        search?: string,
        tx?: DbOrTx
    ): Promise<{ rows: SubscriberRow[]; total: number }> => {
        const client = tx ?? db;
        const where = search
            ? and(
                eq(subscribersTable.clientGuid, clientGuid),
                ilike(subscribersTable.email, `%${escapeLike(search)}%`)
            )
            : eq(subscribersTable.clientGuid, clientGuid);

        const [rows, [{ total }]] = await Promise.all([
            client.select().from(subscribersTable).where(where)
                .orderBy(desc(subscribersTable.createdOn)).limit(limit).offset(offset),
            client.select({ total: count() }).from(subscribersTable).where(where),
        ]);
        return { rows, total };
    },

    listAll: async (clientGuid: string, tx?: DbOrTx): Promise<SubscriberRow[]> => {
        const client = tx ?? db;
        return client.select().from(subscribersTable)
            .where(eq(subscribersTable.clientGuid, clientGuid))
            .orderBy(desc(subscribersTable.createdOn))
            .limit(100000);
    },

    deleteById: async (id: string, clientGuid: string, tx?: DbOrTx): Promise<SubscriberRow | null> => {
        const client = tx ?? db;
        const [deleted] = await client.delete(subscribersTable)
            .where(and(eq(subscribersTable.id, id), eq(subscribersTable.clientGuid, clientGuid)))
            .returning();
        return deleted ?? null;
    },
};
