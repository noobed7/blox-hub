import db from "@/db";
import { mediaTable } from "@/db/index";
import { eq, and, desc } from "drizzle-orm";

export const mediaRepository = {
    
    findByObjectKey: async (params: {
        clientGuid: string;
        objectKey: string;
    }) => {
        const [row] = await db
            .select()
            .from(mediaTable)
            .where(
                and(
                    eq(mediaTable.clientGuid, params.clientGuid),
                    eq(mediaTable.objectKey, params.objectKey)
                )
            )
            .limit(1);

        return row ?? null;
    },

    findById: async (params: {
        id: string;
        clientGuid: string;
    }) => {
        const [row] = await db
            .select()
            .from(mediaTable)
            .where(
                and(
                    eq(mediaTable.id, params.id),
                    eq(mediaTable.clientGuid, params.clientGuid)
                )
            )
            .limit(1);

        return row ?? null;
    },

    list: async (params: {
        clientGuid: string;
    }) => {
        const rows = await db
            .select()
            .from(mediaTable)
            .where(eq(mediaTable.clientGuid, params.clientGuid))
            .orderBy(desc(mediaTable.createdAt), desc(mediaTable.id));

        return rows;
    },

    create: async (params: {
        clientGuid: string;
        objectKey: string;
        url: string;
        filename: string;
        mimeType: string;
        size: number;
        alt?: string;
        caption?: string;
    }) => {

        const [row] = await db.insert(mediaTable).values({
            clientGuid: params.clientGuid,
            objectKey: params.objectKey,
            url: params.url,
            metadata: {
                filename: params.filename,
                mimeType: params.mimeType,
                size: params.size,
                alt: params.alt,
                caption: params.caption,
            },
        }).returning();

        return row ?? null;
    },

    update: async (params: {
        id: string;
        clientGuid: string;
        metadata: typeof mediaTable.$inferSelect.metadata;
    }) => {
        const [row] = await db
            .update(mediaTable)
            .set({ metadata: params.metadata })
            .where(
                and(
                    eq(mediaTable.id, params.id),
                    eq(mediaTable.clientGuid, params.clientGuid)
                )
            )
            .returning();

        return row ?? null;
    },

    delete: async (params: {
        id: string;
        clientGuid: string;
    }) => {
        const [row] = await db
            .delete(mediaTable)
            .where(
                and(
                    eq(mediaTable.id, params.id),
                    eq(mediaTable.clientGuid, params.clientGuid)
                )
            )
            .returning();

        return row ?? null;
    }
}
