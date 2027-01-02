import { collectUrls, extOf, filenameOf, normalizeSourceUrl, objectKeyFor, rewriteValue } from "./urls.mjs";

/**
 * Store interface (implemented by pgStore.mjs, faked in tests):
 *   findCollection(tenant, slug) -> { id } | null
 *   listCollections(tenant) -> [{ id }]
 *   listEntries(tenant, collectionId) -> [{ id, data }]
 *   listCategories(tenant) -> [{ id, image, description }]
 *   listPages(tenant) -> [{ id, content }]
 *   listSharedBlocks(tenant) -> [{ id, props }]
 *   listSettings(tenant) -> [{ id, siteIcon, design }]
 *   findMedia(tenant, objectKey) -> { id, url } | null
 *   insertMedia({ tenant, objectKey, url, filename, mimeType, size }) -> void (no-op on conflict)
 *   updateEntryData / updatePageContent / updateSharedBlockProps / updateCategoryImage /
 *   updateCategoryDescription / updateSiteIcon / updateDesign / updateSharedBlockDraft / updateDesignDraft
 *     (tenant, id, oldValue, newValue) -> boolean
 * Storage interface: head(key) -> { exists, size, contentType }; put(key, body, contentType).
 * download(url) -> { body, contentType }.
 */
const pool = async (items, concurrency, fn) => {
  let i = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (i < items.length) {
      const item = items[i++];
      await fn(item);
    }
  });
  await Promise.all(workers);
};

export const migrateMedia = async ({
  store,
  storage,
  download,
  tenant,
  collectionSlug,
  apply,
  publicDomain,
  hosts,
  concurrency = 4,
  log = () => {},
}) => {
  // No slug means every collection of the tenant.
  let collections;
  if (collectionSlug) {
    const one = await store.findCollection(tenant, collectionSlug);
    if (!one) throw new Error(`Collection "${collectionSlug}" not found for tenant ${tenant}`);
    collections = [one];
  } else {
    collections = await store.listCollections(tenant);
  }
  if (publicDomain === undefined || publicDomain === "") {
    if (apply) throw new Error("R2_PUBLIC_DOMAIN is required with --apply");
  }
  const publicUrlFor = (key) => `${(publicDomain || "https://<R2_PUBLIC_DOMAIN>").replace(/\/+$/, "")}/${key}`;

  const entries = [];
  for (const c of collections) entries.push(...(await store.listEntries(tenant, c.id)));
  const categories = await store.listCategories(tenant);
  const settings = await store.listSettings(tenant);

  // Every column that can hold an image URL and is shown on the public site.
  const targets = [
    { name: "entries", rows: entries, column: "data", update: store.updateEntryData },
    { name: "categories", rows: categories, column: "image", update: store.updateCategoryImage },
    { name: "categories", rows: categories, column: "description", update: store.updateCategoryDescription },
    { name: "pages", rows: await store.listPages(tenant), column: "content", update: store.updatePageContent },
    {
      name: "sharedBlocks",
      rows: await store.listSharedBlocks(tenant),
      column: "props",
      update: store.updateSharedBlockProps,
    },
    // Unpublished builder changes, so publishing them does not bring the old URLs back.
    {
      name: "sharedBlocks",
      rows: await store.listSharedBlocks(tenant),
      column: "draftProps",
      update: store.updateSharedBlockDraft,
    },
    { name: "settings", rows: settings, column: "siteIcon", update: store.updateSiteIcon },
    { name: "settings", rows: settings, column: "design", update: store.updateDesign },
    { name: "settings", rows: settings, column: "designDraft", update: store.updateDesignDraft },
  ];

  const urls = new Set();
  for (const t of targets) for (const row of t.rows) collectUrls(row[t.column], hosts, urls);

  const report = {
    apply,
    uniqueUrls: urls.size,
    alreadyMigrated: 0,
    adoptedFromStorage: 0,
    uploaded: 0,
    wouldUpload: 0,
    failed: [],
    bytesUploaded: 0,
    rows: { entries: 0, categories: 0, pages: 0, sharedBlocks: 0, settings: 0 },
    rowsSkippedConflict: 0,
  };

  // url -> new public URL (only for URLs that are, or in dry-run would be, migrated)
  const mapping = new Map();

  await pool([...urls], concurrency, async (url) => {
    try {
      if (!extOf(url)) throw new Error("unsupported image extension");
      const key = objectKeyFor(tenant, url);
      const existing = await store.findMedia(tenant, key);
      if (existing) {
        mapping.set(url, existing.url);
        report.alreadyMigrated++;
        return;
      }
      if (!apply) {
        mapping.set(url, publicUrlFor(key));
        report.wouldUpload++;
        return;
      }
      let info = await storage.head(key);
      if (info.exists) {
        // Resume: object uploaded by an earlier run that died before registering it.
        report.adoptedFromStorage++;
      } else {
        const dl = await download(url);
        await storage.put(key, dl.body, dl.contentType);
        info = { exists: true, size: dl.body.length, contentType: dl.contentType };
        report.uploaded++;
        report.bytesUploaded += dl.body.length;
      }
      const publicUrl = publicUrlFor(key);
      await store.insertMedia({
        tenant,
        objectKey: key,
        url: publicUrl,
        filename: filenameOf(url),
        mimeType: info.contentType || "application/octet-stream",
        size: info.size,
      });
      mapping.set(url, publicUrl);
      log(`ok   ${url} -> ${key}`);
    } catch (err) {
      report.failed.push({ url, error: err.message });
      log(`FAIL ${url}: ${err.message}`);
    }
  });

  const resolve = (u) => mapping.get(u);

  // A row counts once, even if several of its columns change.
  const updated = new Map();
  for (const t of targets) {
    for (const row of t.rows) {
      const { value, changed } = rewriteValue(row[t.column], hosts, resolve);
      if (!changed) continue;
      if (apply && !(await t.update(tenant, row.id, row[t.column], value))) {
        report.rowsSkippedConflict++;
        continue;
      }
      if (!updated.has(t.name)) updated.set(t.name, new Set());
      updated.get(t.name).add(row.id);
    }
  }
  for (const [name, ids] of updated) report.rows[name] = ids.size;

  // Remaining source URLs after rewrite (failed ones) are what is left to do.
  report.failed.sort((a, b) => a.url.localeCompare(b.url));
  return report;
};

export { normalizeSourceUrl };
