import { test } from "node:test";
import assert from "node:assert/strict";
import { themeToCssVars, themes } from "@/render/themes";
import { themeOverridesSchema, updateSettingsSchema } from "@/types/settings";
import { toPublicSettingsResponse, toSettingsResponse } from "@/mappers/settingsMappers";
import { contactsDocumentTitle, resolveI18n, t } from "@/render/i18n";
import { contactsLayout } from "@/lib/recipe-blog-layouts";

test("overrides layer on top of any preset and unset values keep the preset", () => {
    const vars = themeToCssVars("midnight", { colors: { primary: "10 20% 30%" }, fonts: { heading: "playfair", bodyWeight: 300 } }) as Record<string, unknown>;
    const midnight = themes.find((x) => x.id === "midnight")!;
    assert.equal(vars["--primary"], "10 20% 30%");
    assert.equal(vars["--background"], midnight.colors.background);
    assert.equal(vars["--font-heading"], '"Playfair Display", serif');
    assert.equal(vars["--font-body"], "Inter, sans-serif");
    assert.equal(vars.fontWeight, 300);
    assert.deepEqual(themeToCssVars("midnight", null), themeToCssVars("midnight"));
});

test("overrides accept only safe colours, known fonts and listed weights", () => {
    assert.ok(themeOverridesSchema.safeParse({ colors: { text: "12.5 40% 9%" }, fonts: { ui: "jost", bodyWeight: 500 } }).success);
    for (const bad of [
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
        { other: {} },
    ]) {
        assert.equal(themeOverridesSchema.safeParse(bad).success, false, JSON.stringify(bad));
    }
    assert.ok(updateSettingsSchema.safeParse({ themeOverrides: null }).success);
    assert.equal(updateSettingsSchema.safeParse({ themeOverrides: { colors: { primary: "x" } } }).success, false);
});

test("settings responses expose the overrides and drop stored values that no longer validate", () => {
    const row = { siteTitle: "S", tagline: "", authorName: null, siteIcon: null, homeSlug: null, language: "en", timezone: "UTC", postsPerPage: 10, emailOnComment: true, emailOnSpam: true, emailOnLike: false, requireApproval: false, requirePreviousApproval: true, dateFormat: "d", timeFormat: "H", facebookUrl: null, instagramUrl: null, twitterUrl: null, youtubeUrl: null, metaDescription: null, keywords: null };
    const good = { colors: { accent: "1 2% 3%" } };
    assert.deepEqual(toSettingsResponse({ ...row, themeOverrides: good }).themeOverrides, good);
    assert.deepEqual(toPublicSettingsResponse({ ...row, themeOverrides: good }).themeOverrides, good);
    assert.equal(toPublicSettingsResponse({ ...row, themeOverrides: { colors: { accent: "red; x" } } as never }).themeOverrides, null);
    assert.equal(toPublicSettingsResponse(row).themeOverrides, null);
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
