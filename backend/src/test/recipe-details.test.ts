import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { RecipeDetails } from "@/render/RecipeDetails";
import { applyBinding, type DataContext } from "@/render/schema/binding";
import { assertValidEntryData } from "@/services/entryValidation";
import { buildRecipeJsonLd } from "@/lib/seo";
import { recipeSchemaFields, resolveVideo, isoDuration } from "@/lib/recipe-format";
import { normalizeRecipe, type Recipe } from "@/types/recipe";
import { DEFAULT_I18N, resolveI18n } from "@/render/i18n";

const recipe: Recipe = {
    intro: "Вкусна <b>салата</b>",
    prepMinutes: 15,
    cookMinutes: 75,
    servings: "4",
    ingredientGroups: [{ title: "За соса", items: ["2 домата", "сол"] }],
    stepGroups: [{ title: "", steps: [{ text: "Нарежете", image: "https://x.test/a.jpg" }, { text: "Смесете", image: "javascript:alert(1)" }] }],
    notes: "Сервирайте студена",
    videoUrl: "https://www.youtube.com/watch?v=abcdefghijk",
    introPhotos: ["https://x.test/intro.jpg"],
    ingredientPhotos: ["https://x.test/ing.jpg"],
    photos: ["https://x.test/p.jpg", "javascript:alert(1)"],
    tags: ["lowcarb", "a&b"],
};
const html = (props: object) => renderToStaticMarkup(createElement(RecipeDetails, { i18n: resolveI18n({ language: "bg" }), ...props }));

test("renders every section of a structured recipe safely", () => {
    const out = html({ recipe });
    assert.match(out, /Необходими продукти/);
    assert.match(out, /Начин на приготвяне/);
    assert.match(out, /type="checkbox"/);
    assert.match(out, /За соса/);
    assert.match(out, /1 ч 30 мин/);
    assert.match(out, /youtube-nocookie\.com\/embed\/abcdefghijk/);
    assert.match(out, /Сервирайте студена/);
    assert.ok(!out.includes("javascript:"));
    assert.ok(!out.includes("<b>салата"), "intro is plain text");
});

test("empty sections are skipped and unknown video hosts become links", () => {
    const out = html({ recipe: normalizeRecipe({ intro: "x", videoUrl: "https://evil.test/v" }) });
    assert.ok(!out.includes("Необходими продукти"));
    assert.ok(!out.includes("<iframe"));
    assert.match(out, /href="https:\/\/evil\.test\/v"/);
    assert.equal(resolveVideo("http://youtube.com/watch?v=abcdefghijk")?.kind, "link");
    assert.equal(resolveVideo("javascript:alert(1)"), null);
    assert.deepEqual(resolveVideo("https://vimeo.com/123456"), { kind: "embed", src: "https://player.vimeo.com/video/123456" });
});

test("binding fills the recipe from the entry", () => {
    const entry = (data: Record<string, unknown>) =>
        ({ id: "1", slug: "s", title: "T", excerpt: null, data, categories: [], publishedOn: null, url: "/t" }) as DataContext["entry"];
    const comp = { id: "c", type: "recipe-details" as const, props: { binding: { mode: "field" } } };
    const a = applyBinding(comp, { entry: entry({ recipe }), i18n: DEFAULT_I18N } as DataContext);
    assert.equal((a.recipe as Recipe).servings, "4");
    const b = applyBinding(comp, { entry: entry({}), i18n: DEFAULT_I18N } as DataContext);
    assert.equal(b.recipe, undefined);
});

test("recipe field validation", () => {
    const field = { key: "recipe", label: "Рецепта", type: "recipe", required: true } as never;
    assert.throws(() => assertValidEntryData([field], { recipe: "text" }, false), /invalid/);
    assert.throws(() => assertValidEntryData([field], { recipe: [] }, false), /invalid/);
    assert.throws(() => assertValidEntryData([field], { recipe: { ingredientGroups: [{ title: "", items: [1] }] } }, false), /invalid/);
    assert.throws(() => assertValidEntryData([field], { recipe: { intro: " " } }, true), /required/);
    assert.throws(() => assertValidEntryData([field], {}, true), /required/);
    assert.doesNotThrow(() => assertValidEntryData([field], {}, false));
    assert.doesNotThrow(() => assertValidEntryData([field], { recipe }, true));
});

test("JSON-LD uses the structured recipe", () => {
    assert.equal(isoDuration(90), "PT1H30M");
    assert.equal(isoDuration(45), "PT45M");
    const ld = buildRecipeJsonLd({ url: "https://a.test/r", name: "R", ingredients: ["old"], servings: "9", structured: recipeSchemaFields(recipe) });
    assert.deepEqual(ld.recipeIngredient, ["2 домата", "сол"]);
    assert.equal(ld.prepTime, "PT15M");
    assert.equal(ld.cookTime, "PT1H15M");
    assert.equal(ld.totalTime, "PT1H30M");
    assert.equal(ld.recipeYield, "4");
    const steps = ld.recipeInstructions as { "@type": string }[];
    assert.equal(steps[0]["@type"], "HowToStep");
    const sections = recipeSchemaFields({ ...recipe, stepGroups: [{ title: "Тесто", steps: [{ text: "a" }] }] }).recipeInstructions as { "@type": string }[];
    assert.equal(sections[0]["@type"], "HowToSection");
});

test("photos keep their place, tags link to the tag filter and links are safe", () => {
    const out = html({
        recipe: { ...recipe, intro: "Вижте [тук](https://ok.test/a?x=1) и https://bare.test/b. [лошо](javascript:alert(1))" },
    });
    const at = (s: string) => out.indexOf(s);
    assert.ok(at("intro.jpg") > at("Вижте") && at("intro.jpg") < at("Необходими продукти"));
    assert.ok(at("ing.jpg") > at("2 домата") && at("ing.jpg") < at("Начин на приготвяне"));
    assert.ok(at("p.jpg") > at("abcdefghijk"));
    assert.match(out, /<a [^>]*href="https:\/\/ok\.test\/a\?x=1"[^>]*>тук<\/a>/);
    assert.match(out, /<a [^>]*href="https:\/\/bare\.test\/b"[^>]*>https:\/\/bare\.test\/b<\/a><span>\.<\/span>/);
    assert.ok(!out.includes('href="javascript'));
    assert.match(out, /href="\/search\?q=lowcarb"/);
    assert.match(out, /href="\/search\?q=a%26b"/);
});

test("switching off times and servings hides both", () => {
    const recipe = normalizeRecipe({ prepMinutes: 5, cookMinutes: 7, servings: "4", ingredientGroups: [{ title: "", items: ["x"] }] })!;
    const off = renderToStaticMarkup(createElement(RecipeDetails, { recipe, showTimes: false }));
    assert.doesNotMatch(off, /Servings|Prep|Cook/);
    assert.match(renderToStaticMarkup(createElement(RecipeDetails, { recipe })), /Servings/);
});
