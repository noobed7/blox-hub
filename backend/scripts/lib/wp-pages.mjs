/**
 * Pure helpers for importing the static pages (About, Contacts, the recipes
 * "my mission" page) of the WordPress blog into blox-hub page components.
 * No network access here, and the only query takes the client it is given: the
 * CLI in ../import-wp-pages.mjs does the I/O and these functions are covered by ../test/wp-pages.test.mjs.
 */

/**
 * Static pages the importer publishes as pages of their own: WP slug -> what to
 * build and where it goes. The "recipes" (my mission) page is not one of them:
 * /recipes is the recipe list, so its text goes into the list template as an
 * intro block (see planRecipesIntro).
 */
export const PAGE_KINDS = {
  about: { slug: "about", kind: "about" },
  contacts: { slug: "contacts", kind: "contacts" },
};

/** WP slug of the "my mission" page whose text becomes the recipe list intro. */
export const RECIPES_INTRO_WP_SLUG = "recipes";
export const RECIPES_INTRO_ID = "wp-recipes-intro";
const RECIPES_COVER_ID = "wp-recipes-cover";

const NAMED = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…",
  ndash: "–", mdash: "—", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”",
  laquo: "«", raquo: "»",
};

export const decodeEntities = (s) =>
  (s || "")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&([a-zA-Z]+);/g, (m, n) => (NAMED[n] !== undefined ? NAMED[n] : m));

const stripTags = (html) => decodeEntities((html || "").replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();

/**
 * Removes every <div> whose opening tag matches `openRe`, including nested
 * markup, by counting div open/close tags. Used for Jetpack widgets (sharing,
 * likes, contact forms) that WordPress embeds in the page body.
 */
const removeDivsMatching = (html, openRe) => {
  let out = html;
  let guard = 0;
  for (;;) {
    const m = openRe.exec(out);
    if (!m || guard++ > 500) break;
    const start = m.index;
    const tagRe = /<(\/?)div\b[^>]*>/gi;
    tagRe.lastIndex = start;
    let depth = 0;
    let end = -1;
    let t;
    while ((t = tagRe.exec(out))) {
      depth += t[1] ? -1 : 1;
      if (depth === 0) {
        end = tagRe.lastIndex;
        break;
      }
    }
    if (end < 0) break;
    out = out.slice(0, start) + out.slice(end);
    openRe.lastIndex = 0;
  }
  return out;
};

const JETPACK_DIV = /<div\b[^>]*class=(["'])(?:(?!\1).)*?(sharedaddy|sd-block|sd-sharing|jetpack-likes|jetpack-contact-form|robots-nocontent|wp-block-jetpack-)(?:(?!\1).)*\1[^>]*>/i;

/**
 * Cleans WordPress page HTML for a text block: drops block comments, scripts,
 * embeds, Jetpack sharing/likes widgets and embedded forms (our own contact
 * form replaces them), and empty paragraphs. Everything else is kept as written.
 */
export const cleanWpHtml = (html) => {
  let out = (html || "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|noscript|iframe)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<(script|style|iframe)\b[^>]*\/?>/gi, "");
  out = removeDivsMatching(out, new RegExp(JETPACK_DIV.source, "i"));
  out = out.replace(/<form\b[\s\S]*?<\/form>/gi, "");
  out = out.replace(/<p>(\s|&nbsp;|<br\s*\/?>)*<\/p>/gi, "");
  return out.trim();
};

/** Text content of the WP page body, used to decide whether a text block is needed. */
export const hasVisibleText = (html) => stripTags(html).length > 0;

/** Picks the fields the builder needs from a WP REST page object. */
export const readWpPage = (raw) => ({
  id: raw.id,
  slug: raw.slug,
  title: stripTags(raw.title?.rendered ?? ""),
  html: cleanWpHtml(raw.content?.rendered ?? ""),
  featuredMedia: Number(raw.featured_media) || 0,
  status: raw.status ?? "publish",
});

/** Picks the cover image fields from a WP REST media object. */
export const readWpMedia = (raw) => {
  if (!raw || !raw.source_url) return null;
  return { src: raw.source_url, alt: stripTags(raw.alt_text ?? "") };
};

const block = (id, order, type, props) => ({ id: `wp-${id}`, type, props, order });

/**
 * Builds the component list for one imported page. The order follows the real
 * blog: About = title, cover photo, text; Contacts = title, privacy/intro text,
 * contact form (name, email, message; no subject field).
 */
export const buildPageComponents = ({ kind, page, media, frame = [] }) => {
  const items = [];
  const push = (id, type, props) => items.push([id, type, props]);
  const title = page.title || PAGE_KINDS[kind]?.slug || "";

  push("title", "page-header", { title, description: "", align: "left", size: "3xl", fromCategory: false });

  if (kind === "about") {
    if (media?.src) {
      push("cover", "image-block", { src: media.src, alt: media.alt || title, caption: "", size: "large", alignment: "center" });
    }
    if (hasVisibleText(page.html)) push("text", "text-block", { content: page.html, fontSize: "medium", maxWidth: "full" });
  }

  if (kind === "contacts") {
    if (hasVisibleText(page.html)) push("text", "text-block", { content: page.html, fontSize: "medium", maxWidth: "full" });
    push("form", "contact-form", { title: "", subtitle: "", buttonText: "", showSubject: false, backgroundColor: "" });
  }

  const body = items.map(([id, type, props]) => block(`${kind}-${id}`, 0, type, props));
  const before = frame.filter((c) => c.type !== "footer");
  const after = frame.filter((c) => c.type === "footer");
  return [...before, ...body, ...after].map((c, order) => ({ ...c, order }));
};

/** The published page the public site shows at "/": the one named in settings, else "home". */
export const loadHomePage = async (client, clientGuid) =>
  (
    await client.query(
      `select theme, content from pages
        where client_guid = $1 and status = 'published'
          and slug = coalesce((select nullif(trim(home_slug), '') from settings where client_guid = $1 limit 1), 'home')
        limit 1`,
      [clientGuid]
    )
  ).rows[0] ?? null;

/** The site's own announcement bar, header and footer, taken from its home page. */
export const siteFrame = (content) =>
  (Array.isArray(content) ? content : [])
    .filter((c) => ["announcement-bar", "header", "footer"].includes(c?.type))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

const escapeHtml = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Blocks of the recipe list intro: optional cover photo, then heading and text in one text block. */
export const buildRecipesIntro = ({ page, media }) => {
  const out = [];
  if (media?.src) {
    out.push({ id: RECIPES_COVER_ID, type: "image-block", order: 0, props: { src: media.src, alt: media.alt || page.title, caption: "", size: "large", alignment: "center", style: { hideOnCategory: true } } });
  }
  if (hasVisibleText(page.html)) {
    const heading = page.title ? `<h2>${escapeHtml(page.title)}</h2>` : "";
    out.push({ id: RECIPES_INTRO_ID, type: "text-block", order: 0, props: { content: heading + page.html, fontSize: "medium", maxWidth: "full", style: { hideOnCategory: true } } });
  }
  return out;
};

const isIntro = (c) => c && (c.id === RECIPES_INTRO_ID || c.id === RECIPES_COVER_ID);

/**
 * Plans putting the intro blocks at the top of the recipe list template: right
 * after the leading announcement bar and header, before the rest. Nothing else
 * in the template is touched. Without `overwrite` an existing intro is kept;
 * with it only the intro blocks are replaced (same position).
 * Returns { action: "create" | "skip" | "overwrite" | "none", content }.
 */
export const planRecipesIntro = ({ content, blocks, overwrite }) => {
  const list = Array.isArray(content) ? content : [];
  if (blocks.length === 0) return { action: "none", content: list };
  const has = list.some(isIntro);
  if (has && !overwrite) return { action: "skip", content: list };
  let rest = list;
  let at = 0;
  if (has) {
    at = list.findIndex(isIntro);
    rest = list.filter((c) => !isIntro(c));
  } else {
    while (at < list.length && ["announcement-bar", "header"].includes(list[at]?.type)) at++;
  }
  const next = [...rest.slice(0, at), ...blocks, ...rest.slice(at)].map((c, order) => ({ ...c, order }));
  return { action: has ? "overwrite" : "create", content: next };
};

/**
 * Compares the pages to import with what the tenant already has. A page is
 * created when no row exists with the same slug and target status; an existing
 * row is left alone unless `overwrite` is set.
 */
export const planImport = ({ pages, existing, publish, overwrite }) => {
  const targetStatus = publish ? "published" : "draft";
  return pages.map((p) => {
    const match = existing.find((row) => row.slug === p.slug && row.status === targetStatus);
    const warnings = [];
    if (!match) return { slug: p.slug, action: "create", status: targetStatus, warnings };
    if (!overwrite) return { slug: p.slug, action: "skip", status: targetStatus, existingId: match.id, warnings, reason: "a page with this slug already exists; pass --overwrite to replace its title and content" };
    return { slug: p.slug, action: "overwrite", status: targetStatus, existingId: match.id, warnings };
  });
};

/** Parses CLI arguments. Dry run is the default; --apply is the only way to write. */
export const parseArgs = (argv) => {
  const flags = { apply: false, publish: false, overwrite: false, help: false };
  const positional = [];
  for (const arg of argv) {
    if (arg === "--apply") flags.apply = true;
    else if (arg === "--publish") flags.publish = true;
    else if (arg === "--overwrite") flags.overwrite = true;
    else if (arg === "--help" || arg === "-h") flags.help = true;
    else if (arg.startsWith("--")) throw new Error(`Unknown option ${arg}`);
    else positional.push(arg);
  }
  return { ...flags, clientGuid: positional[0] ?? "" };
};
