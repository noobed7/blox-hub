import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { socialHref } from "@/render/links";
import { ComponentPreview } from "@/render/ComponentPreview";

test("social addresses get a scheme, unsafe ones are dropped", () => {
    assert.equal(socialHref("instagram.com/x"), "https://instagram.com/x");
    assert.equal(socialHref("www.example.com:8080/a"), "https://www.example.com:8080/a");
    assert.equal(socialHref("//example.com"), "https://example.com");
    assert.equal(socialHref(" me@example.com "), "mailto:me@example.com");
    for (const ok of ["https://a.test/x", "mailto:a@b.test", "tel:+359", "/about", "#"]) assert.equal(socialHref(ok), ok);
    for (const bad of ["", "javascript:alert(1)", "JaVaScRiPt:alert(1)", "data:text/html,x", "java\tscript:alert(1)", "@handle", "plain", 5]) {
        assert.equal(socialHref(bad), undefined, String(bad));
    }
});

test("footer, social links and author bio render normalised links with the email icon", () => {
    const links = [{ platform: "Mail", url: "me@example.com" }, { platform: "Website", url: "javascript:alert(1)" }];
    for (const [type, props] of [["social-links", { links }], ["footer", { socialLinks: links }], ["author-bio", { socialLinks: links }]] as const) {
        const html = renderToStaticMarkup(createElement(ComponentPreview, { component: { id: "c", type, props, order: 0 } as never }));
        assert.match(html, /href="mailto:me@example.com"/, type);
        assert.match(html, /lucide-mail/, type);
        assert.doesNotMatch(html, /javascript:/, type);
    }
});
