import { test } from "node:test";
import assert from "node:assert/strict";
import { slugify } from "@/utils/helpers";
import { sanitizeContent } from "@/render/sanitize";
import { assertValidEntryData } from "@/services/entryValidation";
import type { CollectionField } from "@/types/collection";

test("slugify transliterates Bulgarian (streamlined system)", () => {
    assert.equal(slugify("Здравословна салата"), "zdravoslovna-salata");
    assert.equal(slugify("Щrudel Жълъд Чушка Юнак Яйце"), "shtrudel-zhalad-chushka-yunak-yaytse");
    assert.equal(slugify("Баница с извара"), "banitsa-s-izvara");
    assert.equal(slugify("Царевичен хляб"), "tsarevichen-hlyab");
});

test("slugify handles word-final ия and ьо", () => {
    assert.equal(slugify("Българския"), "balgarskia");
    assert.equal(slugify("Италия"), "italia");
    assert.equal(slugify("Кьофте"), "kyofte");
});

test("slugify normalises punctuation, case, accents and whitespace", () => {
    assert.equal(slugify("  Hello,   World!  "), "hello-world");
    assert.equal(slugify("Crème brûlée"), "creme-brulee");
    assert.equal(slugify("a___b---c"), "a-b-c");
    assert.equal(slugify("Рецепта №1 (лесна)"), "retsepta-no1-lesna");
});

test("slugify empty and untransliterable input", () => {
    assert.equal(slugify("   "), "");
    const emoji = slugify("🍕🍕");
    assert.match(emoji, /^item-[0-9a-z]+$/);
    assert.equal(slugify("🍕🍕"), emoji); // deterministic
    assert.notEqual(slugify("🍔"), emoji);
});

test("sanitizer strips scripts, handlers and unsafe URLs", () => {
    const out = sanitizeContent(
        '<p onclick="x()">hi<script>alert(1)</script><a href="javascript:alert(1)">l</a>' +
            '<img src="x" onerror="alert(1)"><iframe src="https://e.test"></iframe></p>'
    );
    assert.ok(!/script|onclick|onerror|javascript:|iframe/i.test(out), out);
    assert.ok(out.includes("<p>hi"));
});

test("sanitizer keeps allowed formatting, images and safe styles", () => {
    const out = sanitizeContent(
        '<h2>T</h2><a href="https://e.test" target="_blank">l</a><img src="https://e.test/a.png" alt="a">' +
            '<p style="text-align:center;color:#fff;position:fixed">x</p>'
    );
    assert.ok(out.includes("<h2>T</h2>"));
    assert.ok(out.includes('href="https://e.test"'));
    assert.ok(out.includes('<img src="https://e.test/a.png" alt="a" />'));
    assert.ok(out.includes("text-align:center"));
    assert.ok(out.includes("color:#fff"));
    assert.ok(!out.includes("position"));
});

test("sanitizer rejects disallowed style values and schemes", () => {
    const out = sanitizeContent(
        '<p style="color:url(javascript:1)">x</p><a href="data:text/html,hi">d</a><a href="mailto:a@b.test">m</a>'
    );
    assert.ok(!out.includes("url("));
    assert.ok(!out.includes("data:"));
    assert.ok(out.includes("mailto:a@b.test"));
});

const fields: CollectionField[] = [
    { key: "time", label: "Time", type: "text", required: true },
    { key: "n", label: "Servings", type: "number" },
    { key: "img", label: "Image", type: "image" },
    { key: "vegan", label: "Vegan", type: "boolean" },
    { key: "items", label: "Items", type: "list", required: true },
];

test("entry validation: drafts may be incomplete, published must be complete", () => {
    assert.doesNotThrow(() => assertValidEntryData(fields, {}, false));
    assert.throws(() => assertValidEntryData(fields, {}, true), { name: "BadRequestError", message: '"Time" is required' });
    assert.throws(() => assertValidEntryData(fields, { time: "5m", items: [] }, true), /"Items" is required/);
    assert.doesNotThrow(() => assertValidEntryData(fields, { time: "5m", items: ["a"] }, true));
});

test("entry validation checks types even for drafts", () => {
    assert.throws(() => assertValidEntryData(fields, { n: "abc" }, false), /"Servings" has an invalid value/);
    assert.throws(() => assertValidEntryData(fields, { vegan: "yes" }, false), /"Vegan"/);
    assert.throws(() => assertValidEntryData(fields, { items: "a" }, false), /"Items"/);
    assert.throws(() => assertValidEntryData(fields, { img: "javascript:alert(1)" }, false), /"Image"/);
    assert.throws(() => assertValidEntryData(fields, { time: 5 }, false), /"Time"/);
    assert.doesNotThrow(() => assertValidEntryData(fields, { n: "4", img: "/a.png", vegan: false }, false));
    assert.doesNotThrow(() => assertValidEntryData(fields, { img: "https://e.test/a.png" }, false));
});
