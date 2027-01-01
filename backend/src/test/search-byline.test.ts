import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { SearchResultsPage } from "@/render/SearchResultsPage";
import { resolveI18n } from "@/render/i18n";

test("search cards show the site author when the entry has none, plus the date", () => {
    const hit = { title: "T", excerpt: null, url: "/r/t", image: null, author: null, publishedOn: new Date("2024-03-05T00:00:00Z") };
    const render = (authorName?: string) =>
        renderToStaticMarkup(createElement(SearchResultsPage, {
            i18n: { ...resolveI18n({ language: "en" }), authorName }, term: "tt", page: 1, hits: [hit as never], total: 1, pages: 1,
        }));
    assert.match(render("Site Author"), /Site Author/);
    assert.match(render("Site Author"), /<time/);
    assert.ok(!render(undefined).includes("by  "));
});

