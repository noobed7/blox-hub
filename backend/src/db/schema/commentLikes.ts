import { pgTable, uuid, varchar, timestamp, primaryKey } from "drizzle-orm/pg-core";
import { tenantsTable } from "./tenants";
import { commentsTable } from "./comments";

/** "Helpful" votes on comments and replies. `voter` is hashed the same way as for likes. */
export const commentLikesTable = pgTable(
    "comment_likes",
    {
        clientGuid: uuid("client_guid")
            .notNull()
            .references(() => tenantsTable.clientGuid),
        commentId: uuid("comment_id")
            .notNull()
            .references(() => commentsTable.id, { onDelete: "cascade" }),
        voter: varchar("voter", { length: 64 }).notNull(),
        createdOn: timestamp("created_on").defaultNow().notNull(),
    },
    (table) => [primaryKey({ columns: [table.commentId, table.voter] })]
);
