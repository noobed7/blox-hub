import { and, count, desc, eq, inArray } from "drizzle-orm";
import db, { DbOrTx } from "@/db";
import { pagesTable } from "@/db/index";
import { PageStatus, PAGE_STATUS } from "../constants/pageStatus";

type PageRow = typeof pagesTable.$inferSelect;
type NewPage = typeof pagesTable.$inferInsert;

export const pageRepository = {
    getDraftBySlug: async (
        slug: string,
        clientGuid: string,
        tx?: DbOrTx
    ): Promise<PageRow | undefined> => {
        const client = tx ?? db;
        return await client.query.pagesTable.findFirst({
            where: and(
                eq(pagesTable.clientGuid, clientGuid),
                eq(pagesTable.slug, slug),
                eq(pagesTable.status, PAGE_STATUS.DRAFT)
            ),
        });
    },

    getBySlugAll: async (
        slug: string,
        clientGuid: string,
        tx?: DbOrTx
    ): Promise<{ draft: PageRow | null; published: PageRow | null }> => {
        const client = tx ?? db;
        const rows = await client.query.pagesTable.findMany({
            where: and(
                eq(pagesTable.clientGuid, clientGuid),
                eq(pagesTable.slug, slug)
            ),
        });
        return {
            draft: rows.find((r) => r.status === PAGE_STATUS.DRAFT) ?? null,
            published: rows.find((r) => r.status === PAGE_STATUS.PUBLISHED) ?? null,
        };
    },
    getPublicBySlug: async (
        slug: string,
        clientGuid: string,
        tx?: DbOrTx
    ): Promise<PageRow | undefined> => {
        const client = tx ?? db;
        return await client.query.pagesTable.findFirst({
            where: and(
                eq(pagesTable.clientGuid, clientGuid),
                eq(pagesTable.slug, slug),
                eq(pagesTable.status, PAGE_STATUS.PUBLISHED)
            ),
        });
    },

    getById: async (id: string, clientGuid: string, tx?: DbOrTx): Promise<PageRow | undefined> => {
        const client = tx ?? db;
        return await client.query.pagesTable.findFirst({
            where: and(
                eq(pagesTable.clientGuid, clientGuid),
                eq(pagesTable.id, id)
            ),
        });
    },

    getTitlesByIds: async (
        ids: string[],
        clientGuid: string,
        tx?: DbOrTx
    ): Promise<Map<string, string>> => {
        if (!ids.length) return new Map();
        const client = tx ?? db;
        const rows = await client
            .select({ id: pagesTable.id, title: pagesTable.title })
            .from(pagesTable)
            .where(and(
                eq(pagesTable.clientGuid, clientGuid),
                inArray(pagesTable.id, ids)
            ));
        return new Map(rows.map((r) => [r.id, r.title]));
    },

    list: async (
        clientGuid: string,
        limit: number,
        offset: number,
        status?: PageStatus
    ): Promise<{ rows: PageRow[]; total: number }> => {
        const where = status
            ? and(eq(pagesTable.clientGuid, clientGuid), eq(pagesTable.status, status))
            : eq(pagesTable.clientGuid, clientGuid);

        const [rows, [{ total }]] = await Promise.all([
            db.select()
                .from(pagesTable)
                .where(where)
                .orderBy(desc(pagesTable.createdOn))
                .limit(limit)
                .offset(offset),
            db.select({ total: count() }).from(pagesTable).where(where),
        ]);

        return { rows, total };
    },

    listPublic: async (clientGuid: string, category?: string): Promise<PageRow[]> => {
        return await db.select()
            .from(pagesTable)
            .where(and(
                eq(pagesTable.clientGuid, clientGuid),
                eq(pagesTable.status, PAGE_STATUS.PUBLISHED),
                category ? eq(pagesTable.category, category) : undefined
            ))
            .orderBy(desc(pagesTable.publishedOn));
    },

    insertBatch: async (pages: NewPage[], tx?: DbOrTx): Promise<PageRow[]> => {
        const client = tx ?? db;
        return await client
            .insert(pagesTable)
            .values(pages)
            .onConflictDoNothing({
                target: [pagesTable.clientGuid, pagesTable.slug, pagesTable.status],
            })
            .returning();
    },

    savePublished: async (record: Omit<NewPage, "status">, tx?: DbOrTx): Promise<PageRow> => {
        const client = tx ?? db;
        const fullRecord = { ...record, status: PAGE_STATUS.PUBLISHED };
        const [result] = await client
            .insert(pagesTable)
            .values(fullRecord)
            .onConflictDoUpdate({
                target: [pagesTable.clientGuid, pagesTable.slug, pagesTable.status],
                set: {
                    title: fullRecord.title!,
                    description: fullRecord.description,
                    category: fullRecord.category,
                    content: fullRecord.content,
                    theme: fullRecord.theme,
                    editedOn: fullRecord.editedOn,
                    publishedOn: fullRecord.publishedOn,
                },
            })
            .returning();
        return result;
    },

    updateDraft: async (
        slug: string,
        clientGuid: string,
        data: Partial<NewPage>,
        tx?: DbOrTx
    ): Promise<PageRow | null> => {
        const client = tx ?? db;
        const [updated] = await client
            .update(pagesTable)
            .set(data)
            .where(and(
                eq(pagesTable.clientGuid, clientGuid),
                eq(pagesTable.slug, slug),
                eq(pagesTable.status, PAGE_STATUS.DRAFT)
            ))
            .returning();
        return updated ?? null;
    },

    deleteBySlug: async (slug: string, clientGuid: string, tx?: DbOrTx): Promise<PageRow[]> => {
        const client = tx ?? db;
        return await client
            .delete(pagesTable)
            .where(and(
                eq(pagesTable.clientGuid, clientGuid),
                eq(pagesTable.slug, slug)
            ))
            .returning();
    },
}
