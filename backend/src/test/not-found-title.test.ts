import { test } from "node:test";
import assert from "node:assert/strict";
import { notFoundDocumentTitle } from "@/render/i18n";

test("not-found document title is the localised heading plus site title", () => {
    assert.equal(notFoundDocumentTitle({ language: "en", siteTitle: "Blog" }), "This page can't be found · Blog");
    assert.equal(notFoundDocumentTitle({ language: "bg", siteTitle: "Блог" }), "Страницата не е намерена · Блог");
    assert.equal(notFoundDocumentTitle(null), "This page can't be found");
});

