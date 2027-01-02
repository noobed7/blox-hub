import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { ComponentPreview } from "@/render/ComponentPreview";
import { resolveI18n } from "@/render/i18n";

const render = (type: string, language = "bg") =>
    renderToStaticMarkup(createElement(ComponentPreview, {
        component: { id: "c", type, props: {}, order: 0 } as never,
        dataContext: { i18n: resolveI18n({ language }) },
    }));

test("empty texts follow the site language", () => {
    assert.match(render("hero"), /Добре дошли/);
    assert.match(render("newsletter"), /Абонирайте се/);
    assert.match(render("contact-form"), /Пиши ми/);
    assert.match(render("share-buttons"), /Сподели:/);
    assert.match(render("contact-form", "en"), /Get in touch/);
});

test("empty headers and post details show no placeholders", () => {
    assert.doesNotMatch(render("page-header"), /Page Title|<h1/);
    assert.doesNotMatch(render("post-meta", "en"), /Author name|January|Category/);
});
