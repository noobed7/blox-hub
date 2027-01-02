/**
 * One-off / re-runnable importer that mirrors the content of a WordPress blog into the
 * tenant's "recipe" collection.
 *
 * It reads the site's public WP REST API (no auth needed), maps posts ->
 * collection entries, categories -> categories, and the post<->category links
 * -> entry_categories. Images are hot-linked to their original URLs.
 *
 * Idempotent: entries/categories are upserted on their (tenant, collection,
 * slug) unique index, so running it again refreshes content in place.
 *
 * With --new-only, posts that already exist here (matched by slug) are left
 * completely alone, as are existing categories; only missing recipes are added.
 * With --dry-run, everything is rolled back at the end.
 *
 * Usage (from backend/):
 *   node --env-file=.env --import tsx scripts/import-wp-recipes.mjs <clientGuid> --wp-base=https://example.com/wp-json/wp/v2 [--new-only] [--dry-run]
 */
import pg from "pg";
import { pathToFileURL } from "node:url";
import { fetchWpJson } from "./lib/wp-fetch.mjs";
import recipeFormat from "../src/data-migrations/recipe-format.ts";

const COLLECTION_SLUG = "recipe";
const { recipeEntryData } = recipeFormat;

// ---------------------------------------------------------------- helpers ---

const BG_MAP = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ж: "zh", з: "z", и: "i",
  й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s",
  т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sht",
  ъ: "a", ь: "y", ю: "yu", я: "ya",
};

const slugify = (input) => {
  const s = (input || "")
    .toLowerCase()
    .split("")
    .map((ch) => (BG_MAP[ch] !== undefined ? BG_MAP[ch] : ch))
    .join("");
  return s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 200);
};

const uniqueSlug = (base, used) => {
  let slug = base || "item";
  let n = 2;
  while (used.has(slug)) slug = `${base}-${n++}`;
  used.add(slug);
  return slug;
};

const NAMED = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…",
  ndash: "–", mdash: "—", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”",
  laquo: "«", raquo: "»",
};

const decodeEntities = (s) =>
  (s || "")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&([a-zA-Z]+);/g, (m, n) =>
      NAMED[n.toLowerCase()] !== undefined ? NAMED[n.toLowerCase()] : m
    );

const stripTags = (html) =>
  decodeEntities((html || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

const firstImg = (html) => {
  const m = (html || "").match(/<img[^>]+src=["']([^"']+)["']/i);
  return m ? m[1] : "";
};

/**
 * Best-effort extraction of the "Нужните продукти" ingredient list. Her posts
 * use the WP block editor: a bold/italic label paragraph, then one italic
 * <p><em>…</em></p> per ingredient, ending at the first plain (non-italic,
 * longer) instructions paragraph. Falls back to <ul>/<br> splitting.
 */
const parseIngredientsDetailed = (html) => {
  let items = [];
  const paragraphs = []; // raw <p>…</p> markup of the paragraphs parsed as ingredients
  const idx = html.search(/Нужн[^<:]*продукт/i);

  if (idx >= 0) {
    // Skip past the label paragraph itself.
    let rest = html.slice(idx);
    const firstClose = rest.indexOf("</p>");
    if (firstClose >= 0) rest = rest.slice(firstClose + 4);

    const pRe = /<p\b[^>]*>([\s\S]*?)<\/p>/gi;
    let m;
    while ((m = pRe.exec(rest))) {
      const inner = m[1];
      const text = stripTags(inner);
      if (!text) continue;
      const hasEm = /<em\b/i.test(inner);
      const outside = stripTags(inner.replace(/<em\b[^>]*>[\s\S]*?<\/em>/gi, " "));
      const isItalic = hasEm && outside.length <= 2; // essentially fully italic
      const looksLikeIngredient = isItalic || text.length <= 70;
      if (looksLikeIngredient) {
        items.push(text);
        paragraphs.push(m[0]);
        if (items.length >= 60) break;
      } else {
        break; // instructions paragraph reached
      }
    }
  }

  if (items.length < 2) {
    const ul = html.match(/<ul[^>]*>([\s\S]*?)<\/ul>/i);
    if (ul) {
      const lis = [...ul[1].matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)]
        .map((m) => stripTags(m[1]))
        .filter(Boolean);
      if (lis.length >= 2) {
        items = lis;
        paragraphs.length = 0; // <ul> fallback: nothing safe to strip from the body
      }
    }
  }

  return {
    items: items.slice(0, 60).map((t) => ({ text: t.slice(0, 400) })),
    paragraphs,
  };
};

const parseIngredients = (html) => parseIngredientsDetailed(html).items;

/**
 * Remove from the body only what was extracted into separate fields: the first
 * <img> whose src is the featured image (with its wrapping <figure> if it has
 * one) and the exact ingredient paragraphs. Anything not found is left alone.
 */
const stripExtracted = (html, picture, paragraphs) => {
  let body = html;
  if (picture) {
    const imgRe = /<img\b[^>]*>/gi;
    let m;
    while ((m = imgRe.exec(body))) {
      const src = m[0].match(/\bsrc=["']([^"']+)["']/i);
      if (!src || src[1] !== picture) continue;
      const figRe = /<figure\b[^>]*>[\s\S]*?<\/figure>/gi;
      let f;
      let range = [m.index, m.index + m[0].length];
      while ((f = figRe.exec(body))) {
        if (f.index <= m.index && f.index + f[0].length >= m.index + m[0].length) {
          range = [f.index, f.index + f[0].length];
          break;
        }
      }
      body = body.slice(0, range[0]) + body.slice(range[1]);
      break;
    }
  }
  for (const para of paragraphs) {
    const i = body.indexOf(para);
    if (i >= 0) body = body.slice(0, i) + body.slice(i + para.length);
  }
  return body;
};

// ------------------------------------------------------------------- main ---

export const importRecipes = async ({ client, tenant, wpBase: API, newOnly = false, fetchJson = fetchWpJson }) => {
  const col = (
    await client.query(
      "select id, client_guid from collections where slug = $1 and client_guid = $2 limit 1",
      [COLLECTION_SLUG, tenant]
    )
  ).rows[0];
  if (!col) throw new Error(`Collection "${COLLECTION_SLUG}" not found`);
  const collectionId = col.id;
  const clientGuid = col.client_guid;
  console.log(`Target collection ${collectionId} (tenant ${clientGuid})`);

  // 1b) Tags -> names, stored in each recipe's tags ------------------------
  const tagNames = new Map(); // wpId -> name
  for (let tagPage = 1; ; tagPage++) {
    const { data } = await fetchJson(`${API}/tags?per_page=100&page=${tagPage}&_fields=id,name`);
    for (const t of data) tagNames.set(t.id, decodeEntities(t.name).trim());
    if (data.length < 100) break;
  }
  console.log(`Tags fetched: ${tagNames.size}`);

  // 2) Posts (paginated) ----------------------------------------------------
  const posts = [];
  let page = 1;
  let totalPages = 1;
  do {
    const { data, headers } = await fetchJson(
      `${API}/posts?per_page=100&page=${page}` +
        `&_fields=id,slug,title,excerpt,content,date,date_gmt,categories,tags,featured_media`
    );
    if (page === 1) totalPages = parseInt(headers.get("x-wp-totalpages") || "1", 10);
    posts.push(...data);
    if (data.length < 100) break;
    page++;
  } while (page <= totalPages);
  console.log(`Posts fetched: ${posts.length}`);

  // Slugs are assigned over all posts, so they match those of earlier runs.
  const usedEntrySlugs = new Set();
  const slugged = posts.map((p) => {
    const title = (decodeEntities(p.title?.rendered).trim() || "Untitled").slice(0, 255);
    const slugBase = slugify(decodeURIComponent(p.slug || "") || title) || "recipe";
    return { p, title, slug: uniqueSlug(slugBase, usedEntrySlugs) };
  });
  let selected = slugged;
  if (newOnly) {
    const { rows } = await client.query(
      "select slug from collection_entries where client_guid = $1 and collection_id = $2",
      [clientGuid, collectionId]
    );
    const existing = new Set(rows.map((r) => r.slug));
    selected = slugged.filter((x) => !existing.has(x.slug));
    console.log(`New posts: ${selected.length}`);
    for (const x of selected) console.log(`  + ${x.slug}`);
  }
  const neededCats = new Set(selected.flatMap((x) => x.p.categories || []));

  // 1) Categories -----------------------------------------------------------
  const { data: wpCats } = await fetchJson(
    `${API}/categories?per_page=100&_fields=id,name,slug,count,description,parent`
  );
  const catMap = new Map(); // wpId -> { uuid, slug }
  const usedCatSlugs = new Set();
  let catCount = 0;
  const keepExisting = newOnly
    ? "name = categories.name" // no change, but still returns the id
    : "name = excluded.name, description = excluded.description";
  // Categories here nest one level, so a deeper term goes under its topmost ancestor.
  const byWpId = new Map(wpCats.map((c) => [c.id, c]));
  const topOf = (c) => {
    let top = c;
    const seen = new Set([c.id]);
    while (byWpId.has(top.parent) && !seen.has(top.parent)) {
      top = byWpId.get(top.parent);
      seen.add(top.id);
    }
    return top === c ? null : top.id;
  };
  const used = wpCats.filter((c) => c.count); // skip empty terms (e.g. the "За мен" page term)
  const parentIds = new Set(used.map(topOf).filter(Boolean));
  for (const id of [...neededCats]) {
    const top = byWpId.has(id) && topOf(byWpId.get(id));
    if (top) neededCats.add(top);
  }
  const inserted = new Set();
  // An empty parent is still needed. It goes last so earlier runs' slugs do not change.
  for (const c of [...used, ...wpCats.filter((c) => !c.count && parentIds.has(c.id))]) {
    const name = decodeEntities(c.name).trim().slice(0, 255);
    const slug = uniqueSlug(slugify(decodeURIComponent(c.slug) || name), usedCatSlugs);
    if (newOnly && !neededCats.has(c.id)) continue;
    const description = c.description
      ? decodeEntities(stripTags(c.description)).slice(0, 1024)
      : null;
    const res = await client.query(
      `insert into categories (client_guid, collection_id, name, slug, description)
       values ($1, $2, $3, $4, $5)
       on conflict (client_guid, collection_id, slug)
         do update set ${keepExisting}
       returning id, (xmax = 0) as inserted`,
      [clientGuid, collectionId, name, slug, description]
    );
    catMap.set(c.id, { uuid: res.rows[0].id, slug });
    if (res.rows[0].inserted) inserted.add(c.id);
    catCount++;
  }
  for (const [wpId, cat] of catMap) {
    const top = catMap.get(topOf(byWpId.get(wpId)));
    if (!top || (newOnly && !inserted.has(wpId))) continue;
    // Never overrides a parent chosen here, and never nests two levels.
    await client.query(
      `update categories set parent_id = $1
       where id = $2 and parent_id is null and id <> $1
         and not exists (select 1 from categories where id = $1 and parent_id is not null)
         and not exists (select 1 from categories where parent_id = $2)`,
      [top.uuid, cat.uuid]
    );
  }
  console.log(`Categories upserted: ${catCount}`);

  // 3) Featured media -------------------------------------------------------
  const mediaIds = [...new Set(selected.map(({ p }) => p.featured_media).filter(Boolean))];
  const mediaMap = new Map();
  for (let i = 0; i < mediaIds.length; i += 100) {
    const chunk = mediaIds.slice(i, i + 100);
    const { data } = await fetchJson(
      `${API}/media?include=${chunk.join(",")}&per_page=100&_fields=id,source_url`
    );
    for (const m of data) mediaMap.set(m.id, m.source_url);
  }
  console.log(`Featured images resolved: ${mediaMap.size}`);

  // 4) Entries + links ------------------------------------------------------
  const catFirstImage = new Map();
  let entryCount = 0;
  let withImage = 0;
  let withIngredients = 0;

  for (const { p, title, slug } of selected) {
    const excerpt =
      decodeEntities(stripTags(p.excerpt?.rendered)).trim().slice(0, 1000) || null;
    const contentHtml = p.content?.rendered || "";
    const picture =
      (p.featured_media && mediaMap.get(p.featured_media)) || firstImg(contentHtml) || "";
    const { items: ingredients, paragraphs: ingredientParas } =
      parseIngredientsDetailed(contentHtml);
    if (picture) withImage++;
    if (ingredients.length) withIngredients++;

    const data = recipeEntryData({
      picture,
      image: picture,
      body: stripExtracted(contentHtml, picture, ingredientParas),
      prepTime: "",
      servings: "",
      ingredients,
      tags: (p.tags || []).map((id) => tagNames.get(id)).filter(Boolean),
    });
    const publishedOn = p.date_gmt
      ? new Date(`${p.date_gmt}Z`)
      : p.date
        ? new Date(p.date)
        : new Date();

    const res = await client.query(
      `insert into collection_entries
         (client_guid, collection_id, slug, title, excerpt, status, data, published_on, created_on, edited_on)
       values ($1, $2, $3, $4, $5, 'published', $6::jsonb, $7, now(), now())
       on conflict (client_guid, collection_id, slug)
         do update set title = excluded.title, excerpt = excluded.excerpt,
                       status = 'published', data = excluded.data,
                       published_on = excluded.published_on, edited_on = now()
       returning id`,
      [clientGuid, collectionId, slug, title, excerpt, JSON.stringify(data), publishedOn]
    );
    const entryId = res.rows[0].id;

    await client.query("delete from entry_categories where entry_id = $1", [entryId]);
    for (const wpCatId of p.categories || []) {
      const cat = catMap.get(wpCatId);
      if (!cat) continue;
      await client.query(
        `insert into entry_categories (entry_id, category_id, client_guid)
         values ($1, $2, $3) on conflict do nothing`,
        [entryId, cat.uuid, clientGuid]
      );
      if (picture && !catFirstImage.has(cat.uuid)) catFirstImage.set(cat.uuid, picture);
    }
    entryCount++;
    if (entryCount % 50 === 0) console.log(`  ...${entryCount}/${selected.length}`);
  }

  // 5) Give each category a cover image (first recipe found in it) -----------
  let catImages = 0;
  for (const [uuid, img] of catFirstImage) {
    const r = await client.query(
      "update categories set image = $1 where id = $2 and (image is null or image = '')",
      [img, uuid]
    );
    catImages += r.rowCount || 0;
  }

  console.log("\n=== Import summary ===");
  console.log(`Categories:        ${catCount}`);
  console.log(`Category covers:   ${catImages}`);
  console.log(`Entries:           ${entryCount}`);
  console.log(`  with image:      ${withImage}`);
  console.log(`  with ingredients:${withIngredients}`);
  return { entries: entryCount, categories: catCount };
};

const main = async () => {
  const args = process.argv.slice(2);
  const unknown = args.filter((a) => a.startsWith("--") && !["--new-only", "--dry-run"].includes(a) && !a.startsWith("--wp-base="));
  const wpBase = args.find((a) => a.startsWith("--wp-base="))?.slice("--wp-base=".length);
  const tenant = args.find((a) => !a.startsWith("--"));
  if (!tenant || !wpBase || unknown.length) {
    throw new Error("Usage: import-wp-recipes.mjs <clientGuid> --wp-base=<url> [--new-only] [--dry-run]");
  }
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const local = url.includes("localhost") || url.includes("127.0.0.1");
  const client = new pg.Client({
    connectionString: url,
    ssl: local ? false : { rejectUnauthorized: false },
  });
  await client.connect();
  const dryRun = args.includes("--dry-run");
  try {
    await client.query("begin");
    await importRecipes({ client, tenant, wpBase, newOnly: args.includes("--new-only") });
    await client.query(dryRun ? "rollback" : "commit");
    console.log(dryRun ? "\nDry run: nothing was written." : "\nDone.");
  } catch (err) {
    await client.query("rollback");
    throw err;
  } finally {
    await client.end();
  }
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((err) => {
    console.error("Import failed:", err.message || err);
    process.exit(1);
  });
}
