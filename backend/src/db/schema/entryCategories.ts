import {
    index,
    pgTable,
    primaryKey,
    uuid,
} from "drizzle-orm/pg-core";
import { tenantsTable } from "./tenants";
import { collectionEntriesTable } from "./collectionEntries";
import { categoriesTable } from "./categories";

/** Many-to-many link between entries and categories. */
export const entryCategoriesTable = pgTable(
    "entry_categories",
    {
        entryId: uuid("entry_id")
            .notNull()
            .references(() => collectionEntriesTable.id, { onDelete: "cascade" }),
        categoryId: uuid("category_id")
            .notNull()
            .references(() => categoriesTable.id, { onDelete: "cascade" }),
        clientGuid: uuid("client_guid")
            .notNull()
            .references(() => tenantsTable.clientGuid),
    },
    (table) => [
        primaryKey({ columns: [table.entryId, table.categoryId] }),
        index("entry_categories_category_idx").on(table.categoryId),
    ]
);
