import {
    pgTable,
    uuid,
    varchar,
    text,
    timestamp,
    boolean,
    pgEnum,
    index,
} from "drizzle-orm/pg-core";
import { tenantsTable } from "./tenants";
import { pagesTable } from "./pages";
import { collectionEntriesTable } from "./collectionEntries";
import { COMMENT_STATUS } from "@/constants/commentStatus";

export const commentStatusEnum = pgEnum("comment_status", [
    COMMENT_STATUS.APPROVED,
    COMMENT_STATUS.PENDING,
    COMMENT_STATUS.SPAM,
]);

export const commentsTable = pgTable(
    "comments",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        clientGuid: uuid("client_guid")
            .notNull()
            .references(() => tenantsTable.clientGuid),
        pageId: uuid("page_id")
            .notNull()
            .references(() => pagesTable.id),
        // Set for comments on a collection entry; null for static page comments.
        entryId: uuid("entry_id").references(() => collectionEntriesTable.id, {
            onDelete: "cascade",
        }),
        author: varchar("author", { length: 255 }).notNull(),
        // Empty when the visitor commented as a guest.
        email: varchar("email", { length: 255 }).notNull(),
        // Optional site the commenter gave; shown as a link on their name.
        website: varchar("website", { length: 255 }),
        content: text("content").notNull(),
        status: commentStatusEnum("status").notNull().default(COMMENT_STATUS.PENDING),
        parentId: uuid("parent_id"),
        // A reply written from the admin.
        isAdmin: boolean("is_admin").notNull().default(false),
        createdOn: timestamp("created_on").defaultNow().notNull(),
    },
    (table) => [
        index("comments_client_guid_idx").on(table.clientGuid),
        index("comments_page_id_idx").on(table.pageId),
        index("comments_entry_id_idx").on(table.entryId),
        index("comments_parent_id_idx").on(table.parentId),
        index("comments_status_idx").on(table.status),
    ]
);
