import { collectUrls, extOf, filenameOf, normalizeSourceUrl, objectKeyFor, rewriteValue } from "./urls.mjs";

/**
 * Store interface (implemented by pgStore.mjs, faked in tests):
 *   findCollection(tenant, slug) -> { id } | null
 *   listEntries(tenant, collectionId) -> [{ id, data }]
 *   listCategories(tenant) -> [{ id, image }]
 *   listPages(tenant) -> [{ id, content }]
 *   findMedia(tenant, objectKey) -> { id, url } | null
 *   insertMedia({ tenant, objectKey, url, filename, mimeType, size }) -> void (no-op on conflict)
 *   updateEntryData / updatePageContent / updateCategoryImage (tenant, id, oldValue, newValue) -> boolean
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
  const collection = await store.findCollection(tenant, collectionSlug);
  if (!collection) throw new Error(`Collection "${collectionSlug}" not found for tenant ${tenant}`);
  if (publicDomain === undefined || publicDomain === "") {
    if (apply) throw new Error("R2_PUBLIC_DOMAIN is required with --apply");
  }
  const publicUrlFor = (key) => `${(publicDomain || "https://<R2_PUBLIC_DOMAIN>").replace(/\/+$/, "")}/${key}`;

  const entries = await store.listEntries(tenant, collection.id);
  const categories = await store.listCategories(tenant);
  const pages = await store.listPages(tenant);

  const urls = new Set();
  for (const e of entries) collectUrls(e.data, hosts, urls);
  for (const c of categories) if (c.image) collectUrls(c.image, hosts, urls);
  for (const p of pages) collectUrls(p.content, hosts, urls);

  const report = {
    apply,
    uniqueUrls: urls.size,
    alreadyMigrated: 0,
    adoptedFromStorage: 0,
    uploaded: 0,
    wouldUpload: 0,
    failed: [],
    bytesUploaded: 0,
    rows: { entries: 0, categories: 0, pages: 0 },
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

  for (const e of entries) {
    const { value, changed } = rewriteValue(e.data, hosts, resolve);
    if (!changed) continue;
    if (!apply) report.rows.entries++;
    else if (await store.updateEntryData(tenant, e.id, e.data, value)) report.rows.entries++;
    else report.rowsSkippedConflict++;
  }
  for (const c of categories) {
    if (!c.image) continue;
    const { value, changed } = rewriteValue(c.image, hosts, resolve);
    if (!changed) continue;
    if (!apply) report.rows.categories++;
    else if (await store.updateCategoryImage(tenant, c.id, c.image, value)) report.rows.categories++;
    else report.rowsSkippedConflict++;
  }
  for (const p of pages) {
    const { value, changed } = rewriteValue(p.content, hosts, resolve);
    if (!changed) continue;
    if (!apply) report.rows.pages++;
    else if (await store.updatePageContent(tenant, p.id, p.content, value)) report.rows.pages++;
    else report.rowsSkippedConflict++;
  }

  // Remaining source URLs after rewrite (failed ones) are what is left to do.
  report.failed.sort((a, b) => a.url.localeCompare(b.url));
  return report;
};

export { normalizeSourceUrl };
