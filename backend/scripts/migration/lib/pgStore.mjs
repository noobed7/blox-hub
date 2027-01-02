import pg from "pg";

/**
 * Postgres-backed store. In dry-run mode the session is forced read-only at
 * the database level, so a bug cannot write even by accident.
 */
export const connectPg = async (databaseUrl, { apply }) => {
  if (!databaseUrl) throw new Error("DATABASE_URL is not set");
  const local = databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1");
  const client = new pg.Client({
    connectionString: databaseUrl,
    ssl: local ? false : { rejectUnauthorized: false },
  });
  await client.connect();
  if (!apply) await client.query("SET default_transaction_read_only = on");
  return { client, store: createPgStore(client) };
};

export const createPgStore = (client) => {
  const q = async (text, params) => (await client.query(text, params)).rows;
  // Optimistic: only updates if the row still holds the value we read. Table and
  // column names come from this file only.
  const replace = (table, column, type) => async (tenant, id, oldVal, newVal) => {
    const encode = type === "jsonb" ? JSON.stringify : (v) => v;
    const cast = type === "jsonb" ? "::jsonb" : "";
    const res = await client.query(
      `update ${table} set ${column} = $1${cast}
       where id = $2 and client_guid = $3 and ${column} = $4${cast}`,
      [encode(newVal), id, tenant, encode(oldVal)]
    );
    return res.rowCount === 1;
  };
  const store = {
    findCollection: async (tenant, slug) => {
      const [r] = await q(
        `select id, single_template_page_id from collections where client_guid = $1 and slug = $2 limit 1`,
        [tenant, slug]
      );
      return r ? { id: r.id, singleTemplatePageId: r.single_template_page_id } : null;
    },
    listCollections: (tenant) => q(`select id from collections where client_guid = $1 order by id`, [tenant]),
    listEntries: (tenant, collectionId) =>
      q(`select id, slug, data from collection_entries where client_guid = $1 and collection_id = $2 order by id`, [
        tenant,
        collectionId,
      ]),
    listEntryRefs: (tenant, collectionId) =>
      q(`select id, slug from collection_entries where client_guid = $1 and collection_id = $2`, [
        tenant,
        collectionId,
      ]),
    listCategories: (tenant) =>
      q(`select id, image, description from categories where client_guid = $1 order by id`, [tenant]),
    listSharedBlocks: (tenant) => q(`select id, props, draft_props as "draftProps" from shared_blocks where client_guid = $1 order by id`, [tenant]),
    listSettings: (tenant) =>
      q(`select id, site_icon as "siteIcon", theme_overrides as design, design_draft as "designDraft" from settings where client_guid = $1`, [tenant]),
    listPages: (tenant) => q(`select id, content from pages where client_guid = $1 order by id`, [tenant]),
    findMedia: async (tenant, objectKey) => {
      const [r] = await q(`select id, url from media where client_guid = $1 and object_key = $2`, [tenant, objectKey]);
      return r ?? null;
    },
    insertMedia: async ({ tenant, objectKey, url, filename, mimeType, size }) => {
      await q(
        `insert into media (client_guid, object_key, url, metadata) values ($1, $2, $3, $4::jsonb)
         on conflict (object_key) do nothing`,
        [tenant, objectKey, url, JSON.stringify({ filename, mimeType, size })]
      );
    },
    updateEntryData: replace("collection_entries", "data", "jsonb"),
    updatePageContent: replace("pages", "content", "jsonb"),
    updateSharedBlockProps: replace("shared_blocks", "props", "jsonb"),
    updateDesign: replace("settings", "theme_overrides", "jsonb"),
    updateSharedBlockDraft: replace("shared_blocks", "draft_props", "jsonb"),
    updateDesignDraft: replace("settings", "design_draft", "jsonb"),
    updateCategoryImage: replace("categories", "image", "text"),
    updateCategoryDescription: replace("categories", "description", "text"),
    updateSiteIcon: replace("settings", "site_icon", "text"),
    listComments: (tenant, entryId) =>
      q(
        `select id, author, website, content, parent_id as "parentId",
                to_char(created_on, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as "createdOn"
         from comments where client_guid = $1 and entry_id = $2`,
        [tenant, entryId]
      ),
    setCommentWebsite: async (tenant, id, website) => {
      await q(`update comments set website = $3 where id = $2 and client_guid = $1 and website is null`, [tenant, id, website]);
    },
    insertComment: async ({ tenant, pageId, entryId, author, website, content, createdOn, parentId }) => {
      const [r] = await q(
        `insert into comments (client_guid, page_id, entry_id, author, email, website, content, status, parent_id, created_on)
         values ($1, $2, $3, $4, '', $5, $6, 'approved', $7, $8::timestamp) returning id`,
        [tenant, pageId, entryId, author, website ?? null, content, parentId, createdOn]
      );
      return r.id;
    },
    transaction: async (fn) => {
      await client.query("BEGIN");
      try {
        const out = await fn(store);
        await client.query("COMMIT");
        return out;
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      }
    },
  };
  return store;
};
