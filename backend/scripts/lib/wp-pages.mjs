/**
 * Pure helpers for importing the static pages (About, Contacts, the recipes
 * "my mission" page) of the WordPress blog into blox-hub page components.
 * No network and no database access here: the CLI in ../import-wp-pages.mjs
 * does the I/O and these functions are covered by ../test/wp-pages.test.mjs.
 */

/** Static pages the importer knows about: WP slug -> what to build and where it goes. */
export const PAGE_KINDS = {
  about: { slug: "about", kind: "about" },
  contacts: { slug: "contacts", kind: "contacts" },
  recipes: { slug: "recipes", kind: "recipes" },
};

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

const JETPACK_DIV = /<div\b[^>]*class="[^"]*(sharedaddy|sd-block|sd-sharing|jetpack-likes|jetpack-contact-form|robots-nocontent|wp-block-jetpack-)[^"]*"[^>]*>/i;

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
 * contact form (name, email, message; no subject field); recipes = title, cover
 * photo if any, text.
 */
export const buildPageComponents = ({ kind, page, media }) => {
  const items = [];
  const push = (id, type, props) => items.push([id, type, props]);
  const title = page.title || PAGE_KINDS[kind]?.slug || "";

  push("title", "page-header", { title, description: "", align: "left", size: "3xl", fromCategory: false });

  if (kind === "about" || kind === "recipes") {
    if (media?.src) {
      push("cover", "image-block", { src: media.src, alt: media.alt || title, caption: "", size: "large", alignment: "center" });
    }
    if (hasVisibleText(page.html)) push("text", "text-block", { content: page.html, fontSize: "medium", maxWidth: "full" });
  }

  if (kind === "contacts") {
    if (hasVisibleText(page.html)) push("text", "text-block", { content: page.html, fontSize: "medium", maxWidth: "full" });
    push("form", "contact-form", { title: "", subtitle: "", buttonText: "Submit", showSubject: false, backgroundColor: "" });
  }

  return items.map(([id, type, props], order) => block(`${kind}-${id}`, order, type, props));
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
    if (publish && p.slug === "recipes") {
      warnings.push("A published page at /recipes takes precedence over the recipe archive at the same address.");
    }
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
