import { test } from "node:test";
import assert from "node:assert/strict";
import { pageStyle, themeCssVars, themes } from "@/render/style";
import { designSchema, updateSettingsSchema } from "@/types/settings";
import { toPublicSettingsResponse, toSettingsResponse } from "@/mappers/settingsMappers";
import { contactsDocumentTitle, resolveI18n, t } from "@/render/i18n";
import { contactsLayout } from "@/lib/recipe-blog-layouts";

test("the blog's colours and fonts layer on top of the preset and unset values keep it", () => {
    const vars = themeCssVars({ preset: "midnight", colors: { primary: "10 20% 30%" }, fonts: { heading: "playfair" } });
    const midnight = themes.find((x) => x.id === "midnight")!;
    assert.equal(vars["--primary"], "10 20% 30%");
    assert.equal(vars["--background"], midnight.colors.background);
    assert.equal(vars["--font-heading"], '"Playfair Display", serif');
    assert.equal(vars["--font-body"], "Inter, sans-serif");
    assert.equal(pageStyle({ fonts: { bodyWeight: 300 } }).fontWeight, 300);
    assert.deepEqual(themeCssVars({ preset: "midnight" }), themeCssVars({ preset: "midnight", colors: {}, fonts: {} }));
});

test("a dark preset also darkens cards, muted areas and borders", () => {
    const vars = themeCssVars({ preset: "midnight" });
    for (const key of ["--card", "--muted", "--border"]) {
        assert.ok(Number(/([\d.]+)%$/.exec(vars[key])![1]) < 50, `${key}: ${vars[key]}`);
    }
});

test("the design accepts only safe colours, known fonts and listed weights", () => {
    assert.ok(designSchema.safeParse({ preset: "forest", colors: { text: "12.5 40% 9%" }, fonts: { ui: "jost", bodyWeight: 500 } }).success);
    for (const bad of [
        { preset: "nope" },
        { colors: { primary: "red" } },
        { colors: { primary: "#ff0000" } },
        { colors: { primary: "10 20% 30%; background: url(x)" } },
        { colors: { primary: "400 20% 30%" } },
        { colors: { primary: "10 120% 30%" } },
        { colors: { unknown: "10 20% 30%" } },
        { fonts: { heading: "Comic Sans" } },
        { fonts: { body: "serif; x:y" } },
        { fonts: { bodyWeight: 350 } },
        { fonts: { bodyWeight: "300" } },
        { parts: { title: { base: { color: "red}body{display:none" } } } },
        { parts: { title: { base: { fontSize: 5000 } } } },
        { types: { nothing: {} } },
        { types: { header: { chip: {} } } },
        { other: {} },
    ]) {
        assert.equal(designSchema.safeParse(bad).success, false, JSON.stringify(bad));
    }
    assert.ok(updateSettingsSchema.safeParse({ design: null }).success);
    assert.equal(updateSettingsSchema.safeParse({ design: { colors: { primary: "x" } } }).success, false);
});

test("settings responses expose the design and drop a stored one that no longer validates", () => {
    const row = { siteTitle: "S", tagline: "", authorName: null, siteIcon: null, homeSlug: null, language: "en", timezone: "UTC", postsPerPage: 10, emailOnComment: true, emailOnSpam: true, emailOnLike: false, requireApproval: false, requirePreviousApproval: true, dateFormat: "d", timeFormat: "H", facebookUrl: null, instagramUrl: null, twitterUrl: null, youtubeUrl: null, metaDescription: null, keywords: null };
    const good = { colors: { accent: "1 2% 3%" } };
    assert.deepEqual(toSettingsResponse({ ...row, design: good }).design, good);
    assert.deepEqual(toPublicSettingsResponse({ ...row, design: good }).design, good);
    assert.equal(toPublicSettingsResponse({ ...row, design: { colors: { accent: "red; x" } } as never }).design, null);
    assert.equal(toPublicSettingsResponse(row).design, null);
});

test("built-in contacts page wording follows the site language", () => {
    assert.equal(contactsDocumentTitle({ language: "en", siteTitle: "Blog" }), "Contact · Blog");
    assert.equal(contactsDocumentTitle({ language: "bg", siteTitle: "Блог" }), "Контакти · Блог");
    assert.equal(contactsDocumentTitle(null), "Contact");
    const i18n = resolveI18n({ language: "en" });
    const layout = contactsLayout("Blog", {
        heading: t(i18n, "contactsTitle"),
        formTitle: t(i18n, "contactFormTitle"),
        formSubtitle: t(i18n, "contactFormSubtitle"),
        formButton: t(i18n, "contactFormButton"),
    });
    assert.equal(layout.find((c) => c.type === "page-header")!.props.title, "Contact");
    assert.equal(layout.find((c) => c.type === "contact-form")!.props.buttonText, "Send");
});
