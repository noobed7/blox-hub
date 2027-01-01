import { and, count, desc, eq } from "drizzle-orm";
import db, { DbOrTx } from "@/db";
import { contactMessagesTable } from "@/db/index";

type MessageRow = typeof contactMessagesTable.$inferSelect;
type NewMessage = typeof contactMessagesTable.$inferInsert;

export const contactMessageRepository = {
    insert: async (message: NewMessage, tx?: DbOrTx): Promise<MessageRow> => {
        const client = tx ?? db;
        const [row] = await client.insert(contactMessagesTable).values(message).returning();
        return row;
    },

    list: async (
        clientGuid: string,
        limit: number,
        offset: number,
        unreadOnly: boolean,
        tx?: DbOrTx
    ): Promise<{ rows: MessageRow[]; total: number; unread: number }> => {
        const client = tx ?? db;
        const tenant = eq(contactMessagesTable.clientGuid, clientGuid);
        const unreadWhere = and(tenant, eq(contactMessagesTable.isRead, false));
        const where = unreadOnly ? unreadWhere : tenant;

        const [rows, [{ total }], [{ unread }]] = await Promise.all([
            client.select().from(contactMessagesTable).where(where)
                .orderBy(desc(contactMessagesTable.createdOn)).limit(limit).offset(offset),
            client.select({ total: count() }).from(contactMessagesTable).where(where),
            client.select({ unread: count() }).from(contactMessagesTable).where(unreadWhere),
        ]);
        return { rows, total, unread };
    },

    setRead: async (id: string, clientGuid: string, isRead: boolean, tx?: DbOrTx): Promise<MessageRow | null> => {
        const client = tx ?? db;
        const [row] = await client.update(contactMessagesTable).set({ isRead })
            .where(and(eq(contactMessagesTable.id, id), eq(contactMessagesTable.clientGuid, clientGuid)))
            .returning();
        return row ?? null;
    },

    deleteById: async (id: string, clientGuid: string, tx?: DbOrTx): Promise<MessageRow | null> => {
        const client = tx ?? db;
        const [row] = await client.delete(contactMessagesTable)
            .where(and(eq(contactMessagesTable.id, id), eq(contactMessagesTable.clientGuid, clientGuid)))
            .returning();
        return row ?? null;
    },
};
