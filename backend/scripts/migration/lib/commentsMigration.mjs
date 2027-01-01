import { createHash } from "node:crypto";
import { decodeEntities, htmlToPlainText, safeDecodeURI, slugify } from "./text.mjs";

export const fingerprint = (entryId, author, createdOnIso, content) =>
  createHash("sha1").update([entryId, author, createdOnIso, content].join("\0")).digest("hex");

const toIso = (c) => {
  const raw = c.date_gmt ? `${c.date_gmt}Z` : c.date ? `${c.date}Z` : null;
  const d = raw ? new Date(raw) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toISOString() : null;
};

/** Resolve WP post id -> entry via the slug rules used by import-healthywithdeni.mjs. */
export const mapPostsToEntries = (posts, entries) => {
  const bySlug = new Map(entries.map((e) => [e.slug, e]));
  const map = new Map();
  const unmatched = [];
  for (const p of posts) {
    const title = decodeEntities(p.title?.rendered || "").trim();
    const candidates = [slugify(safeDecodeURI(p.slug)), slugify(title)].filter(Boolean);
    const hit = candidates.map((s) => bySlug.get(s)).find(Boolean);
    if (hit) map.set(p.id, hit);
    else unmatched.push({ postId: p.id, slug: p.slug });
  }
  return { map, unmatched };
};

/**
 * Pure: WP comments -> flat rows with one level of threading. Replies to
 * replies are re-parented to the top-level ancestor. No email is invented.
 */
export const buildCommentPlan = (wpComments, postToEntry) => {
  const byId = new Map(wpComments.map((c) => [c.id, c]));
  const rows = [];
  const skipped = [];
  const rootOf = (c) => {
    const seen = new Set([c.id]);
    let cur = c;
    while (cur.parent && byId.has(cur.parent) && !seen.has(cur.parent)) {
      cur = byId.get(cur.parent);
      seen.add(cur.id);
    }
    return cur;
  };

  for (const c of wpComments) {
    if (c.status && c.status !== "approved") {
      skipped.push({ wpId: c.id, reason: `status ${c.status}` });
      continue;
    }
    const entry = postToEntry.get(c.post);
    if (!entry) {
      skipped.push({ wpId: c.id, reason: "post has no matching entry" });
      continue;
    }
    const createdOn = toIso(c);
    if (!createdOn) {
      skipped.push({ wpId: c.id, reason: "no valid date" });
      continue;
    }
    const content = htmlToPlainText(c.content?.rendered ?? c.content);
    if (!content) {
      skipped.push({ wpId: c.id, reason: "empty content" });
      continue;
    }
    const author = (decodeEntities(c.author_name || "").trim() || "Anonymous").slice(0, 255);

    let parentWpId = null;
    let note;
    if (c.parent) {
      const root = rootOf(c);
      const rootComment = root && root.id !== c.id ? root : null;
      if (rootComment && rootComment.post === c.post) parentWpId = rootComment.id;
      else note = "orphaned reply imported as top-level";
    }
    const website = /^https?:\/\//i.test(c.author_url || "") ? String(c.author_url).slice(0, 255) : null;
    rows.push({ wpId: c.id, entry, parentWpId, author, website, content, createdOn, note });
  }
  // A parent that itself was skipped (or is not top-level after filtering) -> top-level.
  const kept = new Set(rows.map((r) => r.wpId));
  for (const r of rows) {
    if (r.parentWpId !== null && !kept.has(r.parentWpId)) {
      r.parentWpId = null;
      r.note = "parent not imported; imported as top-level";
    }
  }
  return { rows, skipped };
};

/**
 * Store interface:
 *   findCollection(tenant, slug) -> { id, singleTemplatePageId } | null
 *   listEntryRefs(tenant, collectionId) -> [{ id, slug }]
 *   listComments(tenant, entryId) -> [{ id, author, website, content, createdOn(ISO ms Z), parentId }]
 *   setCommentWebsite(tenant, id, website) -> fills a missing website only
 *   insertComment({ tenant, pageId, entryId, author, content, createdOn, parentId }) -> id
 *   transaction(fn)
 */
export const importComments = async ({ store, wp, tenant, collectionSlug, apply, log = () => {} }) => {
  const collection = await store.findCollection(tenant, collectionSlug);
  if (!collection) throw new Error(`Collection "${collectionSlug}" not found for tenant ${tenant}`);
  if (!collection.singleTemplatePageId)
    throw new Error(`Collection "${collectionSlug}" has no single template page`);
  const pageId = collection.singleTemplatePageId;

  const entries = await store.listEntryRefs(tenant, collection.id);
  const [posts, wpComments] = [await wp.posts(), await wp.comments()];
  const { map: postToEntry, unmatched } = mapPostsToEntries(posts, entries);
  const { rows, skipped } = buildCommentPlan(wpComments, postToEntry);

  const report = {
    apply,
    wpComments: wpComments.length,
    planned: rows.length,
    inserted: 0,
    replies: 0,
    alreadyPresent: 0,
    skipped,
    unmatchedPosts: unmatched,
    notes: rows.filter((r) => r.note).map((r) => ({ wpId: r.wpId, note: r.note })),
  };

  const byEntry = new Map();
  for (const r of rows) {
    if (!byEntry.has(r.entry.id)) byEntry.set(r.entry.id, []);
    byEntry.get(r.entry.id).push(r);
  }

  for (const [entryId, list] of byEntry) {
    const work = async (tx) => {
      const existing = await tx.listComments(tenant, entryId);
      const fpToId = new Map(
        existing.map((c) => [fingerprint(entryId, c.author, c.createdOn, c.content), c.id])
      );
      const wpToDbId = new Map();
      // Top-level first so parents exist before their replies.
      const ordered = [...list.filter((r) => !r.parentWpId), ...list.filter((r) => r.parentWpId)];
      for (const r of ordered) {
        const fp = fingerprint(entryId, r.author, r.createdOn, r.content);
        const have = fpToId.get(fp);
        if (have) {
          wpToDbId.set(r.wpId, have);
          report.alreadyPresent++;
          // Comments imported before the website column existed get it now.
          const row = existing.find((c) => c.id === have);
          if (apply && r.website && row && !row.website) {
            await tx.setCommentWebsite(tenant, have, r.website);
            report.websitesFilled = (report.websitesFilled ?? 0) + 1;
          }
          continue;
        }
        if (!apply) {
          report.inserted++;
          if (r.parentWpId) report.replies++;
          wpToDbId.set(r.wpId, `dry-${r.wpId}`);
          continue;
        }
        const id = await tx.insertComment({
          tenant,
          pageId,
          entryId,
          author: r.author,
          website: r.website,
          content: r.content,
          createdOn: r.createdOn,
          parentId: r.parentWpId ? wpToDbId.get(r.parentWpId) ?? null : null,
        });
        fpToId.set(fp, id);
        wpToDbId.set(r.wpId, id);
        report.inserted++;
        if (r.parentWpId) report.replies++;
      }
    };
    await (apply ? store.transaction(work) : work(store));
    log(`entry ${entryId}: ${list.length} comments processed`);
  }
  return report;
};
