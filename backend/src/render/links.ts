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

const EMAIL = /^[^@/:?#]+@[^@/:?#]+\.[^@/:?#]+$/;
const DOMAIN = /^(?:[\p{L}\p{N}-]+\.)+\p{L}{2,}(?::\d+)?(?:[/?#]|$)/u;

/**
 * The href of a social or contact link. Addresses typed without a scheme get
 * "https://" (or "mailto:" for an email address). Undefined when the value is
 * empty or unsafe (javascript:, data:, ...), so no link is shown.
 */
export const socialHref = (value: unknown): string | undefined => {
    if (typeof value !== "string") return undefined;
    const href = value.trim();
    if (!href || /[\u0000-\u001f\u007f\\\s]/.test(href)) return undefined;
    if (/^(https?:\/\/|mailto:|tel:)/i.test(href)) return href;
    if (href.startsWith("//")) return `https:${href}`;
    if (href.startsWith("/") || href.startsWith("#")) return href;
    if (EMAIL.test(href)) return `mailto:${href}`;
    return DOMAIN.test(href) ? `https://${href}` : undefined;
};
