import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { ComponentPreview } from "@/render/ComponentPreview";
import { type DataContext } from "@/render/schema/binding";
import { resolveI18n } from "@/render/i18n";

const entry = {
    id: "e1", slug: "a", title: "A", excerpt: null, data: {}, publishedOn: null, url: "/r/a",
    categories: [{ id: "1", slug: "one", name: "One" }, { id: "2", slug: "two", name: "Two" }],
};
const ctx = (): DataContext => ({
    i18n: resolveI18n({ language: "en" }),
    results: {
        g: { entries: [entry], categories: [], page: 1, totalPages: 1, total: 1, basePath: "r", categoryBasePath: "cat" },
    },
});

for (const type of ["recipe-grid", "recipe-list", "blog-list"] as const) {
    test(`${type} shows every category, each linked to its category page`, () => {
        const component = { id: "g", type, props: { binding: { mode: "query", query: {} } } };
        const out = renderToStaticMarkup(createElement(ComponentPreview, { component: component as never, dataContext: ctx() }));
        assert.match(out, /<a href="\/r\/cat\/one"[^>]*>One<\/a>/);
        assert.match(out, /<a href="\/r\/cat\/two"[^>]*>Two<\/a>/);
    });
}

test("a card with a plain category string still renders it", () => {
    const component = { id: "x", type: "recipe-grid", props: { recipes: [{ title: "T", category: "Solo" }] } };
    const out = renderToStaticMarkup(createElement(ComponentPreview, { component: component as never }));
    assert.match(out, />Solo</);
});

