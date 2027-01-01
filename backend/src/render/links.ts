/**
 * A link target that is safe to put in an href: a site-relative path ("/x") or
 * an absolute http(s) URL. Anything else (javascript:, data:, protocol-relative
 * "//host", backslash tricks, control characters) falls back to `fallback`.
 */
export const safeHref = (value: unknown, fallback = "/"): string => {
    if (typeof value !== "string") return fallback;
    const href = value.trim();
    if (!href || /[\u0000-\u001f\u007f\\\s]/.test(href)) return fallback;
    if (href.startsWith("/")) return href.startsWith("//") ? fallback : href;
    try {
        const url = new URL(href);
        return url.protocol === "http:" || url.protocol === "https:" ? href : fallback;
    } catch {
        return fallback;
    }
};
