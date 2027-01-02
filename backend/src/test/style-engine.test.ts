import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ComponentPreview } from "@/render/ComponentPreview";
import { resolveI18n } from "@/render/i18n";
import {
    BLOCK_PARTS, BLOG_PARTS, blockParts, collectStyledBlocks, compileStyles, isValidValue, stylesError,
    type Design,
} from "@/render/style";
import { componentSchema } from "@/types/page";

/** Specificity of the selectors used here: attributes and classes, then elements. */
const specificity = (selector: string) =>
    (selector.match(/\[[^\]]*\]/g)?.length ?? 0) * 100 +
    (/:is\(|\sa$/.test(selector.replace(/\[[^\]]*\]/g, "[]")) ? 1 : 0);

const rules = (css: string) =>
    [...css.replace(/@media[^{]+\{([\s\S]*)\}$/, "$1").matchAll(/([^{}\n][^{}]*)\{([^{}]*)\}/g)].map((m) => ({
        selector: m[1].trim(),
        body: m[2],
    }));

const design: Design = {
    parts: { title: { base: { fontSize: 20 } }, link: { base: { color: "#111111" } } },
    types: { "recipe-grid": { title: { base: { fontSize: 30 } } }, "text-block": { link: { base: { color: "#222222" } } } },
};

test("precedence in compiled CSS: preset classes < whole blog < block type < single block", () => {
    const css = compileStyles(design, [{ id: "g1", type: "recipe-grid", styles: { title: { base: { fontSize: 40 } } } }]);
    const size = (value: string) => rules(css).find((r) => r.body === `font-size:${value}`)!.selector;
    const blog = specificity(size("20px"));
    const type = specificity(size("30px"));
    const block = specificity(size("40px"));
    // A preset is only variables and utility classes (one class).
    assert.ok(100 < blog && blog < type && type < block, `${blog} ${type} ${block}`);
});

test("precedence for rich text, which has no attribute on the element itself", () => {
    const css = compileStyles(design, [{ id: "t1", type: "text-block", styles: { link: { base: { color: "#333333" } } } }]);
    const of = (hex: string) =>
        Math.max(...rules(css).filter((r) => r.body === `color:${hex}`).flatMap((r) => r.selector.split(",").map(specificity)));
    assert.ok(of("#111111") < of("#222222") && of("#222222") < of("#333333"));
});

test("wide values apply from 768px, on the computer canvas, and not on the phone canvas", () => {
    const blocks = [{ id: "a", type: "hero", styles: { title: { base: { fontSize: 20 }, wide: { fontSize: 50 } } } }];
    assert.match(compileStyles(null, blocks), /@media \(min-width:768px\)\{[^}]*font-size:50px/);
    assert.match(compileStyles(null, blocks, "wide"), /font-size:50px/);
    assert.doesNotMatch(compileStyles(null, blocks, "wide"), /@media/);
    assert.doesNotMatch(compileStyles(null, blocks, "phone"), /50px/);
});

test("weight and underline reach the links and spans inside tags, details and buttons", () => {
    const styles = { chip: { base: { textDecoration: "underline" } }, meta: { base: { fontWeight: 900 } } };
    const css = compileStyles(null, [{ id: "a", type: "post-meta", styles }]);
    assert.match(css, /\*:not\(\[data-bf-part\]\)\{text-decoration-line:inherit\}/);
    assert.match(css, /\*:not\(\[data-bf-part\]\)\{font-weight:inherit\}/);
});

test("nothing outside the allowed values reaches the CSS", () => {
    const bad = [
        ["color", "red;}body{display:none"], ["color", "#fff"], ["background", "url(x)"], ["fontSize", "20px"],
        ["fontSize", 1000], ["fontFamily", "x"], ["radius", Number.NaN], ["__proto__", 1], ["content", "x"],
    ] as const;
    for (const [prop, value] of bad) assert.equal(isValidValue(prop, value), false, `${prop}=${value}`);
    const styles = { title: { base: { color: "red}", fontSize: "1px" } }, nope: { base: { color: "#000000" } } };
    assert.equal(compileStyles(null, [{ id: "a", type: "hero", styles }]), "");
    assert.equal(compileStyles(null, [{ id: 'a"]{}', type: "hero", styles: { title: { base: { fontSize: 20 } } } }]), "");
    assert.equal(compileStyles({ types: { 'x"]{}': {} } } as Design, []), "");
    assert.equal(compileStyles(null, [{ id: "a", type: "constructor", styles }]), "");
});

test("writes are rejected for unknown parts, settings that do nothing and unsafe ids", () => {
    const hero = blockParts("hero");
    assert.equal(stylesError(hero, { title: { base: { fontSize: 20 } } }), null);
    assert.match(stylesError(hero, { chip: {} })!, /unknown part/);
    assert.match(stylesError(hero, { title: { base: { radius: 2 } } })!, /not a setting/);
    assert.match(stylesError(hero, { title: { tablet: {} } })!, /unknown key/);
    const block = { id: "a", type: "hero", order: 0, props: {} };
    assert.ok(componentSchema.safeParse(block).success);
    assert.equal(componentSchema.safeParse({ ...block, id: "a b" }).success, false);
    assert.equal(componentSchema.safeParse({ ...block, props: { styles: { title: { base: { color: "x" } } } } }).success, false);
});

test("styled blocks are found inside columns", () => {
    const styles = { root: { base: { paddingY: 4 } } };
    const out = collectStyledBlocks([
        { id: "c", type: "two-column-layout", props: { leftContent: [{ id: "l", type: "divider", props: { styles } }] } },
    ]);
    assert.deepEqual(out, [{ id: "l", type: "divider", styles }]);
});

const item = {
    title: "T", excerpt: "E", image: "/i.jpg", category: "C", link: "/l", date: "D", author: "A",
    prepTime: "1", cookTime: "2", servings: "3",
};
const links = [{ label: "L", link: "/l", platform: "Instagram", url: "https://instagram.com/x", text: "x" }];
const link = "see [x](https://example.com)";
const recipe = {
    intro: link, prepMinutes: 5, cookMinutes: 10, servings: "4",
    ingredientGroups: [{ title: "G", items: [link] }],
    stepGroups: [{ title: "S", steps: [{ text: link, image: "/s.jpg" }] }],
    notes: "n", videoUrl: "https://youtu.be/dQw4w9WgXcQ", introPhotos: ["/a.jpg"], ingredientPhotos: ["/b.jpg"],
    photos: ["/c.jpg"], tags: ["tag"],
};
/** Props that make every optional part of a block appear. */
const FULL: Record<string, Record<string, unknown>> = {
    hero: { title: "T", subtitle: "S", searchButtonText: "Go" },
    navigation: { items: links },
    "text-block": { content: "<h2>H</h2><p>p <a href='/a'>a</a></p>" },
    "image-block": { src: "/i.jpg", caption: "C" },
    "image-gallery": { images: [{ src: "/i.jpg", alt: "a", category: "c" }] },
    "category-cards": { categories: [{ name: "N", image: "/i.jpg", link: "/l", description: "D" }] },
    "recipe-grid": { recipes: [item], showByline: true, showMeta: true },
    "popular-recipes": { recipes: [item] },
    sidebar: { title: "T", links, aboutTitle: "A", aboutText: "B", aboutImage: "/a.jpg" },
    newsletter: { title: "T", subtitle: "S", image: "/n.jpg", showImage: true },
    footer: { showNavigation: true, navItems: links, showSocialLinks: true, socialLinks: links, copyrightText: "c" },
    "author-bio": { image: "/a.jpg", name: "N", bio: "B", socialLinks: links },
    "social-links": { links },
    "announcement-bar": { text: "t", linkText: "l" },
    "category-tags": { tags: links },
    "recipe-list": { recipes: [item], showByline: true, showMeta: true },
    pagination: { totalPages: 3, binding: { mode: "query" } },
    "post-meta": { category: "C", author: "A", date: "D" },
    "page-header": { title: "T", description: "D" },
    "ingredients-list": { title: "T", items: [{ text: "x" }] },
    "recipe-details": { recipe },
};
/** Parts that only exist after an interaction or a fetch in the browser. */
const CLIENT_ONLY: Record<string, string[]> = {
    header: ["menu", "link"],
    "comments-section": ["card", "text", "meta"],
};

test("every part offered for a block is in its markup", () => {
    const missing: string[] = [];
    for (const [type, parts] of Object.entries(BLOCK_PARTS)) {
        const html = renderToStaticMarkup(
            createElement(ComponentPreview, {
                component: { id: "b", type, props: FULL[type] ?? {}, order: 0 } as never,
                pageId: "p",
                dataContext: { i18n: resolveI18n({ language: "en" }) },
            })
        );
        for (const part of parts) {
            if (part.within || CLIENT_ONLY[type]?.includes(part.name)) continue;
            if (!html.includes(`data-bf-part="${part.name}"`)) missing.push(`${type}.${part.name}`);
        }
    }
    assert.deepEqual(missing, []);
});

test("every blog-wide part exists on some block", () => {
    for (const p of BLOG_PARTS) {
        assert.ok(Object.values(BLOCK_PARTS).some((parts) => parts.some((x) => x.name === p.name)), p.name);
    }
});
