import { and, asc, count, desc, eq, inArray, ilike, or, sql, ne } from "drizzle-orm";
import { collectionsTable } from "@/db/index";
import db, { DbOrTx } from "@/db";
import { categoriesTable, collectionEntriesTable, entryCategoriesTable } from "@/db/index";
import { EntryStatus } from "@/constants/entryStatus";

type EntryRow = typeof collectionEntriesTable.$inferSelect;
type NewEntry = typeof collectionEntriesTable.$inferInsert;

type ListEntriesOptions = {
    status?: EntryStatus;
    categoryId?: string;
    search?: string;
    limit: number;
    offset: number;
    orderBy?: "publishedOn" | "title" | "createdOn";
    order?: "asc" | "desc";
};

const orderColumn = (key: ListEntriesOptions["orderBy"]) => {
    switch (key) {
        case "title":
            return collectionEntriesTable.title;
        case "publishedOn":
            return collectionEntriesTable.publishedOn;
        default:
            return collectionEntriesTable.createdOn;
    }
};

/** Escapes LIKE/ILIKE wildcards so user input is matched literally. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, (c) => `\\${c}`);

/**
 * ILIKE only folds ASCII when the database uses the C/POSIX locale, so also
 * match lower/upper/capitalised variants built in JS (Cyrillic).
 */
const caseVariantPatterns = (term: string): string[] => {
    const lower = term.toLocaleLowerCase("bg");
    const upper = term.toLocaleUpperCase("bg");
    const [first = "", ...rest] = [...lower];
    const capitalised = first.toLocaleUpperCase("bg") + rest.join("");
    return [...new Set([term, lower, upper, capitalised])].map(
        (v) => `%${escapeLike(v)}%`
    );
};

/** True when any tag of the recipe (data.recipe.tags) contains the term. */
const tagMatches = (patterns: string[]) =>
    sql`exists (select 1 from jsonb_array_elements_text(
        case when jsonb_typeof(${collectionEntriesTable.data} #> '{recipe,tags}') = 'array'
             then ${collectionEntriesTable.data} #> '{recipe,tags}' else '[]'::jsonb end) as tag(name)
        where ${sql.join(patterns.map((pattern) => sql`tag.name ilike ${pattern}`), sql` or `)})`;

export const entryRepository = {
    /** One page of published matches (newest first) plus the total, for the results page. */
    searchPublishedPage: async (clientGuid: string, term: string, limit: number, offset: number) => {
        const patterns = caseVariantPatterns(term);
        const textMatch = patterns.flatMap((pattern) => [
            ilike(collectionEntriesTable.title, pattern),
            ilike(collectionEntriesTable.excerpt, pattern),
        ]);
        const where = and(
            eq(collectionEntriesTable.clientGuid, clientGuid),
            eq(collectionEntriesTable.status, "published"),
            or(...textMatch, tagMatches(patterns))
        );
        const rows = await db
            .select({
                id: collectionEntriesTable.id,
                slug: collectionEntriesTable.slug,
                title: collectionEntriesTable.title,
                excerpt: collectionEntriesTable.excerpt,
                data: collectionEntriesTable.data,
                publishedOn: collectionEntriesTable.publishedOn,
                basePath: collectionsTable.basePath,
            })
            .from(collectionEntriesTable)
            .innerJoin(collectionsTable, eq(collectionsTable.id, collectionEntriesTable.collectionId))
            .where(where)
            .orderBy(desc(collectionEntriesTable.publishedOn), asc(collectionEntriesTable.id))
            .limit(limit)
            .offset(offset);
        const [{ total }] = await db
            .select({ total: count() })
            .from(collectionEntriesTable)
            .where(where);
        return { rows, total: Number(total) };
    },

    searchPublished: async (clientGuid: string, term: string, limit: number) => {
        const patterns = caseVariantPatterns(term);
        const textMatch = patterns.flatMap((pattern) => [
            ilike(collectionEntriesTable.title, pattern),
            ilike(collectionEntriesTable.excerpt, pattern),
        ]);
        return await db
            .select({
                id: collectionEntriesTable.id,
                slug: collectionEntriesTable.slug,
                title: collectionEntriesTable.title,
                excerpt: collectionEntriesTable.excerpt,
                basePath: collectionsTable.basePath,
            })
            .from(collectionEntriesTable)
            .innerJoin(collectionsTable, eq(collectionsTable.id, collectionEntriesTable.collectionId))
            .where(
                and(
                    eq(collectionEntriesTable.clientGuid, clientGuid),
                    eq(collectionEntriesTable.status, "published"),
                    or(...textMatch, tagMatches(patterns))
                )
            )
            .orderBy(desc(collectionEntriesTable.publishedOn))
            .limit(limit);
    },

    listByCollection: async (
        clientGuid: string,
        collectionId: string,
        options: ListEntriesOptions
    ): Promise<{ rows: EntryRow[]; total: number }> => {
        const conditions = [
            eq(collectionEntriesTable.clientGuid, clientGuid),
            eq(collectionEntriesTable.collectionId, collectionId),
        ];

        if (options.status) {
            conditions.push(eq(collectionEntriesTable.status, options.status));
        }

        const search = options.search?.trim();
        if (search) {
            conditions.push(
                or(
                    ...caseVariantPatterns(search).map((p) =>
                        ilike(collectionEntriesTable.title, p)
                    )
                )!
            );
        }

        if (options.categoryId) {
            const entryIds = db
                .select({ id: entryCategoriesTable.entryId })
                .from(entryCategoriesTable)
                .where(inArray(
                    entryCategoriesTable.categoryId,
                    // A category also covers the entries filed under its subcategories.
                    db.select({ id: categoriesTable.id })
                        .from(categoriesTable)
                        .where(and(
                            eq(categoriesTable.clientGuid, clientGuid),
                            or(
                                eq(categoriesTable.id, options.categoryId),
                                eq(categoriesTable.parentId, options.categoryId)
                            )
                        ))
                ));
            conditions.push(inArray(collectionEntriesTable.id, entryIds));
        }

        const where = and(...conditions);
        const col = orderColumn(options.orderBy);
        const direction = options.order === "asc" ? asc(col) : desc(col);

        const [rows, [{ total }]] = await Promise.all([
            db
                .select()
                .from(collectionEntriesTable)
                .where(where)
                .orderBy(direction, desc(collectionEntriesTable.id))
                .limit(options.limit)
                .offset(options.offset),
            db.select({ total: count() }).from(collectionEntriesTable).where(where),
        ]);

        return { rows, total };
    },

    getById: async (id: string, clientGuid: string): Promise<EntryRow | undefined> => {
        return await db.query.collectionEntriesTable.findFirst({
            where: and(
                eq(collectionEntriesTable.id, id),
                eq(collectionEntriesTable.clientGuid, clientGuid)
            ),
        });
    },

    getBySlug: async (
        collectionId: string,
        slug: string,
        clientGuid: string,
        status?: EntryStatus
    ): Promise<EntryRow | undefined> => {
        const conditions = [
            eq(collectionEntriesTable.clientGuid, clientGuid),
            eq(collectionEntriesTable.collectionId, collectionId),
            eq(collectionEntriesTable.slug, slug),
        ];
        if (status) {
            conditions.push(eq(collectionEntriesTable.status, status));
        }
        return await db.query.collectionEntriesTable.findFirst({
            where: and(...conditions),
        });
    },

    getTitlesByIds: async (
        ids: string[],
        clientGuid: string
    ): Promise<Map<string, string>> => {
        if (!ids.length) return new Map();
        const rows = await db
            .select({ id: collectionEntriesTable.id, title: collectionEntriesTable.title })
            .from(collectionEntriesTable)
            .where(and(
                eq(collectionEntriesTable.clientGuid, clientGuid),
                inArray(collectionEntriesTable.id, ids)
            ));
        return new Map(rows.map(r => [r.id, r.title]));
    },

    create: async (data: NewEntry, tx?: DbOrTx): Promise<EntryRow> => {
        const client = tx ?? db;
        const [created] = await client
            .insert(collectionEntriesTable)
            .values(data)
            .returning();
        return created;
    },

    update: async (
        id: string,
        clientGuid: string,
        data: Partial<NewEntry>,
        tx?: DbOrTx
    ): Promise<EntryRow | null> => {
        const client = tx ?? db;
        const [updated] = await client
            .update(collectionEntriesTable)
            .set(data)
            .where(and(
                eq(collectionEntriesTable.id, id),
                eq(collectionEntriesTable.clientGuid, clientGuid)
            ))
            .returning();
        return updated ?? null;
    },

    delete: async (id: string, clientGuid: string, tx?: DbOrTx): Promise<EntryRow | null> => {
        const client = tx ?? db;
        const [deleted] = await client
            .delete(collectionEntriesTable)
            .where(and(
                eq(collectionEntriesTable.id, id),
                eq(collectionEntriesTable.clientGuid, clientGuid)
            ))
            .returning();
        return deleted ?? null;
    },

    countByCollection: async (collectionId: string, clientGuid: string): Promise<number> => {
        const [{ total }] = await db
            .select({ total: count() })
            .from(collectionEntriesTable)
            .where(and(
                eq(collectionEntriesTable.clientGuid, clientGuid),
                eq(collectionEntriesTable.collectionId, collectionId)
            ));
        return total;
    },

    // --- category links (many-to-many) ---

    /** Whether an entry outside the collection is filed under the category. */
    hasCategoryOutside: async (
        categoryId: string,
        collectionId: string,
        clientGuid: string
    ): Promise<boolean> => {
        const [row] = await db
            .select({ id: collectionEntriesTable.id })
            .from(entryCategoriesTable)
            .innerJoin(collectionEntriesTable, eq(entryCategoriesTable.entryId, collectionEntriesTable.id))
            .where(and(
                eq(entryCategoriesTable.categoryId, categoryId),
                eq(collectionEntriesTable.clientGuid, clientGuid),
                ne(collectionEntriesTable.collectionId, collectionId)
            ))
            .limit(1);
        return Boolean(row);
    },

    getCategoryIds: async (entryId: string): Promise<string[]> => {
        const rows = await db
            .select({ categoryId: entryCategoriesTable.categoryId })
            .from(entryCategoriesTable)
            .where(eq(entryCategoriesTable.entryId, entryId));
        return rows.map((r) => r.categoryId);
    },

    getCategoryIdsForEntries: async (
        entryIds: string[]
    ): Promise<Map<string, string[]>> => {
        if (!entryIds.length) return new Map();
        const rows = await db
            .select({
                entryId: entryCategoriesTable.entryId,
                categoryId: entryCategoriesTable.categoryId,
            })
            .from(entryCategoriesTable)
            .where(inArray(entryCategoriesTable.entryId, entryIds));

        const map = new Map<string, string[]>();
        for (const row of rows) {
            const list = map.get(row.entryId) ?? [];
            list.push(row.categoryId);
            map.set(row.entryId, list);
        }
        return map;
    },

    setCategories: async (
        entryId: string,
        categoryIds: string[],
        clientGuid: string,
        tx?: DbOrTx
    ): Promise<void> => {
        const client = tx ?? db;
        await client
            .delete(entryCategoriesTable)
            .where(eq(entryCategoriesTable.entryId, entryId));

        if (categoryIds.length) {
            await client.insert(entryCategoriesTable).values(
                categoryIds.map((categoryId) => ({ entryId, categoryId, clientGuid }))
            );
        }
    },
};
