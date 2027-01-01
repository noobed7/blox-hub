// Pure text helpers (shared by the image and comment migrations).

const BG_MAP = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ж: "zh", з: "z", и: "i",
  й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s",
  т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sht",
  ъ: "a", ь: "y", ю: "yu", я: "ya",
};

/** Same transliteration as scripts/import-healthywithdeni.mjs (keeps slugs aligned). */
export const slugify = (input) => {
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

export const safeDecodeURI = (s) => {
  try {
    return decodeURIComponent(s || "");
  } catch {
    return s || "";
  }
};

const NAMED = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…",
  ndash: "–", mdash: "—", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”",
  laquo: "«", raquo: "»",
};

const cp = (n) => {
  try {
    return String.fromCodePoint(n);
  } catch {
    return "";
  }
};

export const decodeEntities = (s) =>
  (s || "")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => cp(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => cp(parseInt(d, 10)))
    .replace(/&([a-zA-Z]+);/g, (m, n) =>
      NAMED[n.toLowerCase()] !== undefined ? NAMED[n.toLowerCase()] : m
    );

/**
 * HTML -> plain text. Paragraph/line breaks become newlines, every other tag is
 * dropped (including script/style bodies), entities are decoded. The result is
 * never re-interpreted as HTML by the comment renderer, so no markup survives.
 */
export const htmlToPlainText = (html) => {
  const text = decodeEntities(
    String(html || "")
      .replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|blockquote|h[1-6])\s*>/gi, "\n\n")
      .replace(/<[^>]*>/g, "")
  );
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.replace(/[ \t\u00a0]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
};
