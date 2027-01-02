import { createHash } from "node:crypto";

/** Extensions we accept and migrate; everything else is reported and left alone. */
export const IMAGE_EXT = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
};

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Matches absolute / protocol-relative URLs on an allowlisted host under
 * /wp-content/uploads/. Stops at whitespace, quotes, angle brackets, parens.
 */
export const buildUrlRegex = (hosts) =>
  new RegExp(
    `(?<![A-Za-z0-9.-])(?:https?:)?\\/\\/(?:${hosts.map(escapeRe).join("|")})\\/wp-content\\/uploads\\/[^\\s"'<>()\\\\]+`,
    "gi"
  );

/** Split a regex match into the URL proper and trailing prose punctuation. */
const trimMatch = (m) => {
  // An encoded "&" belongs to the query string; other entities (quotes, brackets) end the URL.
  let url = m.replace(/&(?:quot|apos|lt|gt|#0*(?:34|39|60|62)|#x0*(?:22|27|3c|3e));.*$/is, "");
  url = url.replace(/[.,;:!?]+$/, "");
  return { url, rest: m.slice(url.length) };
};

/** Canonical fetchable form: https, no fragment, percent-encoded path. Null if unusable. */
export const normalizeSourceUrl = (raw) => {
  try {
    const plain = raw.replace(/&(?:amp|#0*38|#x0*26);/gi, "&");
    const u = new URL(plain.startsWith("//") ? `https:${plain}` : plain);
    u.protocol = "https:";
    u.hash = "";
    return u.href;
  } catch {
    return null;
  }
};

export const extOf = (url) => {
  try {
    const p = new URL(url).pathname.toLowerCase();
    const m = p.match(/\.[a-z0-9]+$/);
    return m && IMAGE_EXT[m[0]] ? m[0] : null;
  } catch {
    return null;
  }
};

/** Deterministic storage key: same source URL -> same key, forever (idempotency). */
export const objectKeyFor = (tenant, normalizedUrl) => {
  const u = new URL(normalizedUrl);
  const canon = `${u.hostname.replace(/^www\./, "")}${u.pathname}${u.search}`;
  const hash = createHash("sha256").update(canon).digest("hex").slice(0, 32);
  const ext = extOf(normalizedUrl);
  if (!ext) throw new Error(`Unsupported image extension: ${normalizedUrl}`);
  return `uploads/${tenant}/wp-${hash}${ext}`;
};

export const filenameOf = (normalizedUrl) => {
  const base = new URL(normalizedUrl).pathname.split("/").pop() || "image";
  try {
    return decodeURIComponent(base).slice(0, 255);
  } catch {
    return base.slice(0, 255);
  }
};

export const isAllowedHost = (hostname, hosts) => hosts.includes(hostname.toLowerCase());

/**
 * Walk any JSON-ish value. Every string has its source URLs passed through
 * `resolve(normalizedUrl) -> newUrl | undefined` (undefined keeps the original).
 * Returns { value, changed } without mutating the input. Object keys are left
 * alone. Works for plain image fields, rich HTML (src, srcset, href) and nested
 * page component props alike.
 */
export const rewriteValue = (value, hosts, resolve) => {
  const re = buildUrlRegex(hosts);
  let changed = false;
  const walk = (v) => {
    if (typeof v === "string") {
      const out = v.replace(re, (m) => {
        const { url, rest } = trimMatch(m);
        const norm = normalizeSourceUrl(url);
        const repl = norm ? resolve(norm) : undefined;
        if (!repl) return m;
        changed = true;
        return repl + rest;
      });
      return out;
    }
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === "object") {
      const o = {};
      for (const [k, val] of Object.entries(v)) o[k] = walk(val);
      return o;
    }
    return v;
  };
  const result = walk(value);
  return { value: result, changed };
};

/** Collect the distinct normalized source URLs present in a value. */
export const collectUrls = (value, hosts, into = new Set()) => {
  rewriteValue(value, hosts, (u) => {
    into.add(u);
    return undefined;
  });
  return into;
};
