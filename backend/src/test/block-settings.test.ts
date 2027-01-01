import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { ComponentPreview } from "@/render/ComponentPreview";
import { pageStyle, themes } from "@/render/style";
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

test("header: title wrapping is opt-in", () => {
    assert.match(render("header", { title: "Site" }), /truncate/);
    const wrapped = render("header", { title: "Site", titleWrap: true });
    assert.match(wrapped, /break-words/);
    assert.doesNotMatch(wrapped, /truncate/);
});

test("header: sticky is off unless chosen", () => {
    assert.doesNotMatch(render("header", { title: "Site" }), /sticky/);
    assert.match(render("header", { title: "Site", sticky: true }), /sticky/);
});

test("hero: the gradient is a theme colour class and a photo gets an overlay", () => {
    const plain = render("hero", {});
    assert.match(plain, /bg-gradient-to-b/);
    assert.doesNotMatch(plain, /<img/);
    const photo = render("hero", { backgroundImage: "/p.jpg", overlayOpacity: 0.3 });
    assert.match(photo, /<img src="\/p\.jpg"/);
    assert.match(photo, /opacity:0\.3/);
});

test("hero: search placeholder and button are configurable", () => {
    const plain = render("hero", {});
    assert.doesNotMatch(plain, /<button/);
    const out = render("hero", { searchPlaceholder: "Find it", searchButtonText: "Go" });
    assert.match(out, /placeholder="Find it"/);
    assert.match(out, /<button[^>]*type="submit"[^>]*>Go<\/button>/);
});

for (const [type, key] of cards) {
    test(`${type}: square image is opt-in`, () => {
        const props = { [key]: [item] };
        assert.doesNotMatch(render(type, props), /aspect-square/);
        assert.match(render(type, { ...props, imageShape: "square" }), /aspect-square/);
    });
}

for (const [type, key] of cards.filter(([t]) => t !== "recipe-list")) {
    test(`${type}: full excerpt drops the line clamp and uses the body font`, () => {
        const props = { [key]: [item] };
        assert.match(render(type, props), /line-clamp-2/);
        const out = render(type, { ...props, fullExcerpt: true });
        assert.doesNotMatch(out, /line-clamp-2/);
        assert.match(out, /font-body/);
    });
}

test("category tags: readable base size, and no fixed colours or fonts in the markup", () => {
    const tags = [{ label: "A", link: "/a" }];
    for (const variant of ["pills", "underline", "minimal"]) {
        const out = render("category-tags", { tags, variant });
        assert.match(out, /text-base font-heading text-foreground/);
        assert.doesNotMatch(out, /style=/);
    }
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
    assert.match(render("newsletter", { image: "/n.jpg", showImage: true }), /<img[^>]*src="\/n\.jpg"/);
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
});

test("themes: body weight and display font only apply to themes that set them", () => {
    assert.equal(pageStyle({ preset: "default" }).fontWeight, undefined);
    assert.equal(pageStyle({ preset: "heritage" }).fontWeight, undefined);
    const editorial = pageStyle({ preset: "editorial" });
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

test("hidden blocks are not rendered, category-only hiding applies on category pages", () => {
    assert.equal(render("divider", { hidden: true }), "");
    assert.match(render("divider", { hideOnCategory: true }), /<hr/);
});

test("rich text keeps the prose styles that draw lists", () => {
    assert.match(render("text-block", {}), /prose bf-prose/);
});
