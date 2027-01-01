/**
 * Re-runnable importer for the static pages of the WordPress blog
 * (the blog named by WP_API_BASE): About ("about") and Contacts ("contacts") become pages,
 * and the recipes "my mission" page ("recipes") becomes an intro block at the top
 * of the recipe list template (no separate page at /recipes, which stays the
 * list of all recipes). Reads the public WP REST API (/wp-json/wp/v2/pages and
 * /media) and writes to one tenant.
 *
 * Safety:
 *  - Dry run by default: prints the plan and writes nothing.
 *  - Existing pages are never changed unless --overwrite is given. The intro
 *    block is added once (by id); --overwrite replaces only that block.
 *  - Pages are created as drafts unless --publish is given.
 *  - Only the pages table is written (the new pages and the recipe list
 *    template, where only the intro block is added). Recipe entries, settings
 *    and the home page are not touched.
 *
 * Usage (from backend/, with WP_API_BASE=https://example.com/wp-json/wp/v2):
 *   node --env-file=.env scripts/import-wp-pages.mjs <clientGuid>                 # dry run
 *   node --env-file=.env scripts/import-wp-pages.mjs <clientGuid> --apply         # create drafts
 *   node --env-file=.env scripts/import-wp-pages.mjs <clientGuid> --apply --publish
 *   add --overwrite to replace an existing page with the same slug and status
 */
import pg from "pg";
import { randomUUID } from "node:crypto";
import { fetchWpJson } from "./lib/wp-fetch.mjs";
import { PAGE_KINDS, RECIPES_INTRO_WP_SLUG, buildPageComponents, buildRecipesIntro, parseArgs, planImport, planRecipesIntro, loadHomePage, readWpMedia, readWpPage, siteFrame } from "./lib/wp-pages.mjs";

const API = process.env.WP_API_BASE;

const USAGE = `Usage: WP_API_BASE=<url> node --env-file=.env scripts/import-wp-pages.mjs <clientGuid> [--apply] [--publish] [--overwrite]`;

const fetchJson = async (url) => (await fetchWpJson(url)).data;

const fetchPage = async (wpSlug) => {
  const list = await fetchJson(`${API}/pages?slug=${encodeURIComponent(wpSlug)}&_fields=id,slug,title,content,featured_media,status`);
  if (!Array.isArray(list) || list.length === 0) throw new Error(`WP page "${wpSlug}" not found`);
  const page = readWpPage(list[0]);
  let media = null;
  if (page.featuredMedia) {
    media = readWpMedia(await fetchJson(`${API}/media/${page.featuredMedia}?_fields=source_url,alt_text`));
  }
  return { page, media };
};

const main = async () => {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(USAGE);
    return;
  }
  if (!args.clientGuid || !API) throw new Error(USAGE);

  const fetched = [];
  for (const wpSlug of Object.keys(PAGE_KINDS)) {
    fetched.push({ kind: wpSlug, ...(await fetchPage(wpSlug)) });
  }

  const intro = await fetchPage(RECIPES_INTRO_WP_SLUG);
  const introBlocks = buildRecipesIntro(intro);

  const url = process.env.DATABASE_URL;
  let template = null;
  let client = null;
  let existing = [];
  let homeTheme = null;
  let frame = [];
  if (url) {
    const local = url.includes("localhost") || url.includes("127.0.0.1");
    client = new pg.Client({ connectionString: url, ssl: local ? false : { rejectUnauthorized: false } });
    await client.connect();
    const slugs = fetched.map((f) => PAGE_KINDS[f.kind].slug);
    existing = (
      await client.query(
        "select id, slug, status from pages where client_guid = $1 and slug = any($2::text[])",
        [args.clientGuid, slugs]
      )
    ).rows.map((r) => ({ id: r.id, slug: r.slug, status: r.status }));
    const home = await loadHomePage(client, args.clientGuid);
    homeTheme = home?.theme ?? null;
    frame = siteFrame(home?.content);
    console.log(
      frame.length
        ? `From your home page: ${frame.map((c) => c.type).join(", ")}`
        : "warning: no header or footer found on your home page; imported pages will have none"
    );
    template = (
      await client.query(
        `select p.id, p.content from collections c join pages p on p.id = c.archive_template_page_id
         where c.client_guid = $1 and c.slug = 'recipe' and p.client_guid = $1`,
        [args.clientGuid]
      )
    ).rows[0] ?? null;
  } else {
    console.log("DATABASE_URL is not set: planning without checking existing pages.");
  }

  const plans = planImport({
    pages: fetched.map((f) => ({ slug: PAGE_KINDS[f.kind].slug, kind: f.kind })),
    existing,
    publish: args.publish,
    overwrite: args.overwrite,
  });

  const rows = fetched.map((f, i) => ({
    ...plans[i],
    title: f.page.title,
    components: buildPageComponents({ kind: f.kind, page: f.page, media: f.media, frame }),
    theme: homeTheme,
  }));

  for (const row of rows) {
    console.log(`\n[${row.action}] /${row.slug} (${row.status}) "${row.title}"`);
    for (const w of row.warnings) console.log(`  warning: ${w}`);
    if (row.reason) console.log(`  ${row.reason}`);
    console.log(`  blocks: ${row.components.map((c) => c.type).join(", ")}`);
  }

  const introPlan = template
    ? planRecipesIntro({ content: template.content, blocks: introBlocks, overwrite: args.overwrite })
    : { action: "none" };
  console.log(`\n[${introPlan.action}] recipe list intro ("${intro.page.title}") at the top of the recipe list template`);
  if (!template) console.log(client ? "  no recipe list template found for this tenant; nothing to change" : "  template not checked (no DATABASE_URL)");
  if (introPlan.action === "skip") console.log("  an intro block exists already; pass --overwrite to replace it");

  if (!args.apply) {
    console.log("\nDry run: nothing was written. Re-run with --apply to write.");
    if (client) await client.end();
    return;
  }

  if (!client) throw new Error("DATABASE_URL is required with --apply");
  const now = new Date().toISOString();
  try {
    await client.query("begin");
    for (const row of rows) {
      if (row.action === "skip") continue;
      const content = JSON.stringify(row.components);
      if (row.action === "overwrite") {
        await client.query(
          "update pages set title = $2, content = $3::jsonb, theme = $4, edited_on = $5 where id = $1",
          [row.existingId, row.title, content, row.theme, now]
        );
      } else {
        await client.query(
          `insert into pages (id, client_guid, slug, title, content, theme, status, created_on, edited_on, published_on)
           values ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $8, $9)`,
          [
            randomUUID(), args.clientGuid, row.slug, row.title, content, row.theme, row.status, now,
            row.status === "published" ? now : null,
          ]
        );
      }
    }
    if (introPlan.action === "create" || introPlan.action === "overwrite") {
      await client.query("update pages set content = $2::jsonb, edited_on = $3 where id = $1", [template.id, JSON.stringify(introPlan.content), now]);
    }
    await client.query("commit");
    console.log("\nDone.");
  } catch (err) {
    await client.query("rollback");
    throw err;
  } finally {
    await client.end();
  }
};

main().catch((err) => {
  console.error(err.message || err);
  process.exitCode = 1;
});
