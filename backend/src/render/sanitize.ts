import sanitizeHtml from "sanitize-html";

const OPTIONS: sanitizeHtml.IOptions = {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(["img", "h1", "h2", "u", "s", "del", "ins"]),
    allowedAttributes: {
        a: ["href", "name", "target", "rel"],
        img: ["src", "alt", "title", "width", "height", "loading"],
        "*": ["class", "style"],
    },
    allowedStyles: {
        "*": {
            "text-align": [/^(left|right|center|justify)$/],
            color: [/^#[0-9a-f]{3,8}$/i, /^rgba?\([\d\s,.%]+\)$/],
        },
    },
    allowedSchemes: ["http", "https", "mailto", "tel"],
};

/** Strips scripts, event handlers and unsafe URLs from author-provided HTML. */
export const sanitizeContent = (html: string): string => sanitizeHtml(html, OPTIONS);
