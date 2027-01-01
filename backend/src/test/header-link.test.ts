import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { ComponentPreview } from "@/render/ComponentPreview";
import { safeHref } from "@/render/links";
import { resolveI18n } from "@/render/i18n";

const header = (props: Record<string, unknown>) =>
    renderToStaticMarkup(
        createElement(ComponentPreview, {
            component: { id: "h", type: "header", props, order: 0 } as never,
            dataContext: { i18n: resolveI18n({ language: "en" }) },
        })
    );

test("safeHref allows relative paths and http(s) URLs only", () => {
    assert.equal(safeHref("/recipes"), "/recipes");
    assert.equal(safeHref(" /a?b=1#c "), "/a?b=1#c");
    assert.equal(safeHref("https://example.com/x"), "https://example.com/x");
    assert.equal(safeHref("http://example.com"), "http://example.com");
    for (const bad of ["javascript:alert(1)", " JavaScript:alert(1)", "data:text/html,x", "//evil.test", "/\\evil.test", "\\\\evil", "vbscript:x", "mailto:a@b.c", "relative/path", "https://a b", "/a\nb", "", "   ", null, undefined, 5]) {
        assert.equal(safeHref(bad), "/", String(bad));
    }
    assert.equal(safeHref("javascript:x", "/home"), "/home");
});

test("header: the title and the logo both link, to the home page unless titleLink is set", () => {
    const base = header({ title: "Site", logo: "/logo.png" });
    assert.equal((base.match(/<a [^>]*href="\/"/g) ?? []).length, 2);
    const custom = header({ title: "Site", logo: "/logo.png", titleLink: "/start" });
    assert.equal((custom.match(/<a [^>]*href="\/start"/g) ?? []).length, 2);
    assert.match(header({ title: "Site", titleLink: "https://example.com/" }), /<a [^>]*href="https:\/\/example.com\/"/);
});

test("header: an unsafe titleLink falls back to the home page", () => {
    const html = header({ title: "Site", logo: "/logo.png", titleLink: "javascript:alert(1)" });
    assert.doesNotMatch(html, /javascript:/);
    assert.equal((html.match(/<a [^>]*href="\/"/g) ?? []).length, 2);
});
