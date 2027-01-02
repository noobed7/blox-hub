import { retryWaitMs } from "../../lib/wp-fetch.mjs";
import { isAllowedHost } from "./urls.mjs";

export class MigrationError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "MigrationError";
    this.code = code;
  }
}

export const DEFAULT_LIMITS = {
  maxBytes: 15 * 1024 * 1024,
  maxRedirects: 5,
  timeoutMs: 30_000,
};

const baseType = (h) => (h || "").split(";")[0].trim().toLowerCase();

/** Detect image type from magic bytes; null if not an allowed raster image. */
export const sniffImageType = (buf) => {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return "image/png";
  if (buf.length >= 6 && /^GIF8[79]a$/.test(buf.subarray(0, 6).toString("latin1"))) return "image/gif";
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("latin1") === "RIFF" &&
    buf.subarray(8, 12).toString("latin1") === "WEBP"
  )
    return "image/webp";
  if (buf.length >= 12 && buf.subarray(4, 8).toString("latin1") === "ftyp") {
    const brand = buf.subarray(8, 12).toString("latin1");
    if (brand === "avif" || brand === "avis") return "image/avif";
  }
  return null;
};

/**
 * GET with manual redirect handling: every hop must be https and on the
 * allowlist. Returns the final 200 Response (body unread).
 */
export const fetchAllowlisted = async (url, opts) => {
  const {
    fetchImpl = fetch,
    allowedHosts,
    maxRedirects = DEFAULT_LIMITS.maxRedirects,
    timeoutMs = DEFAULT_LIMITS.timeoutMs,
    headers = {},
  } = opts;
  let current = url;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    let u;
    try {
      u = new URL(current);
    } catch {
      throw new MigrationError("bad_url", `Invalid URL: ${current}`);
    }
    if (u.protocol !== "https:") throw new MigrationError("bad_scheme", `Only https allowed: ${current}`);
    if (u.username || u.password) throw new MigrationError("bad_url", "Credentials in URL not allowed");
    if (!isAllowedHost(u.hostname, allowedHosts))
      throw new MigrationError("host_not_allowed", `Host not allowlisted: ${u.hostname}`);
    const res = await fetchImpl(current, {
      redirect: "manual",
      headers,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      res.body?.cancel?.().catch?.(() => {});
      if (!loc) throw new MigrationError("bad_redirect", `Redirect without Location from ${current}`);
      current = new URL(loc, current).href;
      continue;
    }
    if (!res.ok) {
      res.body?.cancel?.().catch?.(() => {});
      const error = new MigrationError("http_status", `HTTP ${res.status} for ${current}`);
      error.status = res.status;
      error.retryAfter = res.headers.get("retry-after");
      throw error;
    }
    return { response: res, finalUrl: current };
  }
  throw new MigrationError("too_many_redirects", `More than ${maxRedirects} redirects for ${url}`);
};

const readCapped = async (res, maxBytes) => {
  const len = Number(res.headers.get("content-length"));
  if (Number.isFinite(len) && len > maxBytes)
    throw new MigrationError("too_large", `Content-Length ${len} exceeds ${maxBytes}`);
  if (!res.body) {
    const b = Buffer.from(await res.arrayBuffer());
    if (b.length > maxBytes) throw new MigrationError("too_large", `Body exceeds ${maxBytes}`);
    return b;
  }
  const chunks = [];
  let total = 0;
  for await (const chunk of res.body) {
    total += chunk.length;
    if (total > maxBytes) {
      res.body.cancel?.().catch?.(() => {});
      throw new MigrationError("too_large", `Body exceeds ${maxBytes} bytes`);
    }
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
};

/**
 * Download one image safely. Checks: https + allowlisted host on every redirect
 * hop, redirect cap, declared content-type is an allowed image type, size cap
 * (header and streamed), and magic bytes agree with an allowed type.
 */
export const downloadImage = async (url, opts) => {
  const limits = { ...DEFAULT_LIMITS, ...opts };
  const { response, finalUrl } = await fetchAllowlisted(url, { ...limits, headers: { accept: "image/*" } });
  const declared = baseType(response.headers.get("content-type"));
  const allowed = new Set(["image/jpeg", "image/png", "image/gif", "image/webp", "image/avif"]);
  if (!allowed.has(declared)) {
    response.body?.cancel?.().catch?.(() => {});
    throw new MigrationError("bad_content_type", `Unexpected content-type "${declared}" for ${url}`);
  }
  const body = await readCapped(response, limits.maxBytes);
  if (body.length === 0) throw new MigrationError("empty", `Empty body for ${url}`);
  const sniffed = sniffImageType(body);
  if (!sniffed) throw new MigrationError("bad_content", `Body is not a supported image: ${url}`);
  return { body, contentType: sniffed, finalUrl };
};

/** Fetch a JSON document from an allowlisted host (WordPress REST API). */
export const fetchJson = async (url, opts) => {
  const limits = { ...DEFAULT_LIMITS, maxBytes: 25 * 1024 * 1024, ...opts };
  const retries = opts.retries ?? 3;
  let lastErr;
  let busy = 0;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const { response } = await fetchAllowlisted(url, { ...limits, headers: { accept: "application/json" } });
      const ct = baseType(response.headers.get("content-type"));
      if (!ct.includes("json")) throw new MigrationError("bad_content_type", `Expected JSON, got "${ct}"`);
      const buf = await readCapped(response, limits.maxBytes);
      return { data: JSON.parse(buf.toString("utf8")), headers: response.headers };
    } catch (err) {
      lastErr = err;
      // Rate limited: wait much longer, and do not spend one of the ordinary attempts.
      if (err.status === 429 && busy < 5) {
        busy++;
        attempt--;
        await new Promise((r) => setTimeout(r, retryWaitMs(busy, err.retryAfter, (opts.retryDelayMs ?? 500) * 10)));
        continue;
      }
      const fatal = err instanceof MigrationError && ["host_not_allowed", "bad_scheme", "bad_content_type"].includes(err.code);
      if (fatal || attempt === retries) break;
      await new Promise((r) => setTimeout(r, (opts.retryDelayMs ?? 500) * attempt));
    }
  }
  throw new Error(`GET ${url} failed: ${lastErr?.message}`);
};
