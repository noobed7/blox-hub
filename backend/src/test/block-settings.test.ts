import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { ComponentPreview } from "@/render/ComponentPreview";
import { themeToCssVars, themes } from "@/render/themes";
import { resolveI18n, t } from "@/render/i18n";

const render = (type: string, props: Record<string, unknown> = {}) =>
    renderToStaticMarkup(
        createElement(ComponentPreview, {
            component: { id: "b", type, props, order: 0 } as never,
            dataContext: { i18n: resolveI18n({ language: "en" }) },
        })
    );

const cards = [
    ["recipe-grid", "recipes"],
    ["recipe-list", "recipes"],
] as const;
const item = { title: "Card title", excerpt: "A long excerpt for the card.", image: "/x.jpg", category: "Cat" };

test("header: title style, weight and wrapping are opt-in", () => {
    const base = render("header", { title: "Site" });
    assert.match(base, /font-bold truncate/);
    assert.doesNotMatch(base, /italic/);
    const styled = render("header", { title: "Site", titleStyle: "italic", titleWeight: "light", titleWrap: true });
    assert.match(styled, /font-style:italic/);
    assert.match(styled, /font-light/);
    assert.match(styled, /break-words/);
    assert.doesNotMatch(styled, /truncate/);
});

test("header: sticky is off unless chosen", () => {
    assert.doesNotMatch(render("header", { title: "Site" }), /sticky/);
    assert.match(render("header", { title: "Site", sticky: true }), /sticky/);
});

test("announcement bar uses the chosen colours", () => {
    const out = render("announcement-bar", { text: "Hi", backgroundColor: "#123456", textColor: "#abcdef" });
    assert.match(out, /background-color:#123456/);
    assert.match(out, /color:#abcdef/);
});

test("hero: plain background colour replaces the gradient only when no image is set", () => {
    assert.match(render("hero", {}), /linear-gradient/);
    const plain = render("hero", { backgroundColor: "#eeeeee" });
    assert.match(plain, /background-color:#eeeeee/);
    assert.doesNotMatch(plain, /linear-gradient/);
    assert.match(render("hero", { backgroundColor: "#eeeeee", backgroundImage: "/p.jpg" }), /linear-gradient/);
});

test("hero: search placeholder and button are configurable", () => {
    const plain = render("hero", {});
    assert.doesNotMatch(plain, /<button/);
    const out = render("hero", { searchPlaceholder: "Find it", searchButtonText: "Go", searchButtonColor: "#112233", searchButtonTextColor: "#fefefe" });
    assert.match(out, /placeholder="Find it"/);
    assert.match(out, /<button type="submit"[^>]*background-color:#112233[^>]*color:#fefefe[^>]*>Go<\/button>/);
});

for (const [type, key] of cards) {
    test(`${type}: square image and larger title are opt-in`, () => {
        const props = { [key]: [item] };
        const base = render(type, props);
        assert.doesNotMatch(base, /aspect-square/);
        assert.doesNotMatch(base, /text-3xl sm:text-4xl/);
        const out = render(type, { ...props, imageShape: "square", titleSize: "xl" });
        assert.match(out, /aspect-square/);
        assert.match(out, /text-3xl sm:text-4xl/);
    });
}

for (const [type, key] of cards.filter(([t]) => t !== "recipe-list")) {
    test(`${type}: full excerpt drops the line clamp and uses the body font`, () => {
        const props = { [key]: [item] };
        assert.match(render(type, props), /line-clamp-2/);
        const out = render(type, { ...props, fullExcerpt: true });
        assert.doesNotMatch(out, /line-clamp-2/);
        assert.match(out, /font-family:var\(--font-body, sans-serif\)/);
    });
}

test("category tags: text size defaults to base and can be larger or smaller", () => {
    const tags = [{ label: "A", link: "/a" }];
    assert.match(render("category-tags", { tags }), /text-base/);
    for (const size of ["sm", "lg", "xl"]) assert.match(render("category-tags", { tags, textSize: size }), new RegExp(`text-${size}`));
});

test("category tags: font, size, underline and colour are configurable", () => {
    const tags = [{ label: "One", link: "/one" }];
    const base = render("category-tags", { tags });
    assert.match(base, /var\(--font-heading, serif\)/);
    assert.doesNotMatch(base, /underline/);
    const out = render("category-tags", { tags, variant: "minimal", font: "ui", textSize: "xs", underlined: true, color: "accent" });
    assert.match(out, /var\(--font-ui, sans-serif\)/);
    assert.match(out, /text-xs/);
    assert.match(out, /underline underline-offset-4/);
    assert.match(out, /color:hsl\(var\(--accent\)\)/);
});

test("footer: social icons only when navigation is off", () => {
    const props = {
        showNavigation: false,
        navItems: [{ label: "NavLink", link: "/n" }],
        showSocialLinks: true,
        socialLinks: [{ platform: "Instagram", url: "https://instagram.com/x" }],
    };
    const out = render("footer", props);
    assert.doesNotMatch(out, /NavLink/);
    assert.match(out, /aria-label="Instagram"/);
    assert.match(render("footer", { ...props, showNavigation: true }), /NavLink/);
});

test("newsletter: subtitle can be hidden and the privacy notice stays", () => {
    const shown = render("newsletter", { subtitle: "Sub line" });
    assert.match(shown, /Sub line/);
    const hidden = render("newsletter", { subtitle: "Sub line", showSubtitle: false });
    assert.doesNotMatch(hidden, /Sub line/);
    assert.doesNotMatch(hidden, /Get the latest recipes/);
    const consent = t(resolveI18n({ language: "en" }), "newsletterConsent");
    assert.ok(consent);
    assert.ok(hidden.includes(consent.replace(/'/g, "&#x27;")) || hidden.includes(consent));
});

test("newsletter: optional image above the title", () => {
    assert.doesNotMatch(render("newsletter", { image: "/n.jpg" }), /\/n\.jpg/);
    assert.match(render("newsletter", { image: "/n.jpg", showImage: true }), /<img src="\/n\.jpg"/);
});

test("popular list: titles only without thumbnails", () => {
    const recipes = [{ title: "Only title", image: "/thumb.jpg", link: "/a" }];
    assert.match(render("popular-recipes", { recipes }), /thumb\.jpg/);
    const out = render("popular-recipes", { recipes, showThumbnails: false });
    assert.doesNotMatch(out, /thumb\.jpg/);
    assert.match(out, /Only title/);
});

test("author box: circular photo by default, other shapes selectable", () => {
    assert.match(render("author-bio", { image: "/a.jpg" }), /rounded-full/);
    assert.doesNotMatch(render("author-bio", { image: "/a.jpg", imageShape: "square" }), /rounded-full/);
});

test("image block: cover can be full width on phones without rounded corners", () => {
    const base = render("image-block", { src: "/c.jpg" });
    assert.match(base, /rounded-lg/);
    assert.doesNotMatch(base, /max-sm:/);
    const full = render("image-block", { src: "/c.jpg", fullWidthOnMobile: true, size: "full" });
    assert.match(full, /max-sm:px-0/);
    assert.match(full, /max-sm:max-w-none/);
    assert.match(full, /sm:rounded-lg/);
    assert.doesNotMatch(full, /(^|[ "])rounded-lg/);
    const square = render("image-block", { src: "/c.jpg", rounded: false });
    assert.doesNotMatch(square, /rounded-lg/);
});

test("themes: body weight and display font only apply to themes that set them", () => {
    assert.equal((themeToCssVars("default") as Record<string, unknown>).fontWeight, undefined);
    assert.equal((themeToCssVars("heritage") as Record<string, unknown>).fontWeight, undefined);
    const editorial = themeToCssVars("editorial") as Record<string, unknown>;
    assert.equal(editorial.fontWeight, 300);
    assert.match(String(editorial["--font-heading"]), /Playfair Display/);
    assert.notEqual(editorial["--font-heading"], editorial["--font-body"]);
    assert.ok(themes.some((t) => t.id === "editorial"));
});

test("recipe grids and lists show times, servings and the link of typed items", () => {
    const item = { title: "T", prepTime: "5 prep", cookTime: "7 cook", servings: "2 srv", link: "/r/t" };
    for (const type of ["recipe-grid", "recipe-list"]) {
        const html = render(type, { showMeta: true, recipes: [item] });
        for (const text of [/5 prep/, /7 cook/, /2 srv/, /href="\/r\/t"/]) assert.match(html, text, type);
    }
});

test("small and large text keep the prose styles that draw lists", () => {
    assert.match(render("text-block", { fontSize: "small" }), /prose prose-sm/);
    assert.match(render("text-block", { fontSize: "large" }), /prose prose-lg/);
});
