import { decodeEntities } from "./text.mjs";
import { mapPostsToEntries } from "./commentsMigration.mjs";

const key = (s) => s.toLocaleLowerCase("bg");

/** Existing tags first (kept as they are), then new names not already present. */
export const mergeTags = (existing, wanted) => {
  const out = [...existing];
  const seen = new Set(existing.map(key));
  for (const name of wanted) {
    if (seen.has(key(name))) continue;
    seen.add(key(name));
    out.push(name);
  }
  return out;
};

/** Where an entry keeps its tags: the recipe format, or the old flat key. */
const tagsOf = (data) => {
  if (data && typeof data.recipe === "object" && data.recipe) {
    return { path: "recipe", tags: Array.isArray(data.recipe.tags) ? data.recipe.tags : [] };
  }
  return { path: "flat", tags: Array.isArray(data?.tags) ? data.tags : [] };
};

export const withTags = (data, tags) =>
  tagsOf(data).path === "recipe"
    ? { ...data, recipe: { ...data.recipe, tags } }
    : { ...data, tags };

/**
 * Adds the blog's tags to entries that already exist. Nothing else is touched:
 * existing tags stay, unmatched posts are reported, rows are updated only if
 * unchanged since they were read. Safe to re-run.
 *
 * Store: findCollection, listEntries(tenant, collectionId) -> [{ id, slug, data }],
 * updateEntryData(tenant, id, oldData, newData) -> boolean.
 */
export const addTags = async ({ store, wp, tenant, collectionSlug, apply, log = () => {} }) => {
  const collection = await store.findCollection(tenant, collectionSlug);
  if (!collection) throw new Error(`Collection "${collectionSlug}" not found for tenant ${tenant}`);
  const entries = await store.listEntries(tenant, collection.id);
  const [posts, wpTags] = [await wp.postTags(), await wp.tags()];
  const names = new Map(wpTags.map((t) => [t.id, decodeEntities(t.name || "").trim()]));
  const { map, unmatched } = mapPostsToEntries(posts, entries);
  const byEntry = new Map();
  for (const p of posts) {
    const entry = map.get(p.id);
    if (!entry) continue;
    const wanted = (p.tags || []).map((id) => names.get(id)).filter(Boolean);
    byEntry.set(entry.id, { entry, wanted: mergeTags(byEntry.get(entry.id)?.wanted ?? [], wanted) });
  }
  const report = { apply, posts: posts.length, updated: 0, alreadyComplete: 0, conflicts: 0, tagsAdded: 0, unmatchedPosts: unmatched };
  for (const { entry, wanted } of byEntry.values()) {
    const { tags } = tagsOf(entry.data);
    const merged = mergeTags(tags, wanted);
    if (merged.length === tags.length) {
      report.alreadyComplete++;
      continue;
    }
    log(`${entry.slug}: +${merged.slice(tags.length).join(", ")}`);
    report.tagsAdded += merged.length - tags.length;
    if (!apply) {
      report.updated++;
      continue;
    }
    const ok = await store.updateEntryData(tenant, entry.id, entry.data, withTags(entry.data, merged));
    if (ok) report.updated++;
    else report.conflicts++;
  }
  return report;
};
