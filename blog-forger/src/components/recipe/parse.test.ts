import { describe, it, expect } from "vitest";
import {
    headingSection,
    legacyToRecipe,
    mergeSplitIntoRecipe,
    parseMinutes,
    splitIngredientLines,
    splitRecipeText,
    splitSteps,
    youtubeWatchUrl,
} from "./parse";
import { emptyRecipe } from "@/lib/recipe";

const PASTED = `Чудесна лятна салата, която се прави за 10 минути.

Нужните продукти:
- 3 домата
- 1 краставица
• 200 г сирене
2 с.л. зехтин

Начин на приготвяне:
1. Нарежете зеленчуците на кубчета.
2. Добавете сиренето и зехтина.

Разбъркайте леко и сервирайте.

Бележки
Най-вкусна е със студено сирене.`;

describe("headings", () => {
    it("recognises Bulgarian and English headings", () => {
        expect(headingSection("Продукти")).toBe("ingredients");
        expect(headingSection("Нужните продукти:")).toBe("ingredients");
        expect(headingSection("**Съставки**")).toBe("ingredients");
        expect(headingSection("Начин на приготвяне")).toBe("steps");
        expect(headingSection("Приготвяне:")).toBe("steps");
        expect(headingSection("Бележки")).toBe("notes");
        expect(headingSection("Ingredients")).toBe("ingredients");
        expect(headingSection("Method")).toBe("steps");
        expect(headingSection("Добавете продукти към тенджерата")).toBeNull();
    });
});

describe("splitRecipeText", () => {
    it("splits a whole recipe", () => {
        const r = splitRecipeText(PASTED);
        expect(r.foundHeadings).toBe(true);
        expect(r.intro).toBe("Чудесна лятна салата, която се прави за 10 минути.");
        expect(r.ingredients).toEqual(["3 домата", "1 краставица", "200 г сирене", "2 с.л. зехтин"]);
        expect(r.steps).toEqual([
            "Нарежете зеленчуците на кубчета.",
            "Добавете сиренето и зехтина.",
            "Разбъркайте леко и сервирайте.",
        ]);
        expect(r.notes).toBe("Най-вкусна е със студено сирене.");
    });

    it("keeps everything as intro when there are no headings", () => {
        const r = splitRecipeText("Просто текст\nвтори ред");
        expect(r.foundHeadings).toBe(false);
        expect(r.intro).toBe("Просто текст\nвтори ред");
    });

    it("keeps quantities that look like numbering in ingredients", () => {
        expect(splitIngredientLines("2 яйца\n- 1 ч.л. сол\n\n  500 мл мляко ")).toEqual([
            "2 яйца",
            "1 ч.л. сол",
            "500 мл мляко",
        ]);
    });
});

describe("splitSteps", () => {
    it("uses paragraphs when present, lines otherwise", () => {
        expect(splitSteps("Първо.\nпродължение\n\nВтора стъпка.")).toEqual(["Първо. продължение", "Втора стъпка."]);
        expect(splitSteps("1) Едно\n2) Две")).toEqual(["Едно", "Две"]);
    });
});

describe("mergeSplitIntoRecipe", () => {
    it("never overwrites what is there", () => {
        const existing = {
            ...emptyRecipe(),
            intro: "Моето въведение",
            ingredientGroups: [{ title: "", items: ["1 яйце"] }],
            stepGroups: [{ title: "", steps: [{ text: "Стъпка", image: "/a.jpg" }] }],
            notes: "Стара бележка",
        };
        const merged = mergeSplitIntoRecipe(existing, splitRecipeText(PASTED));
        expect(merged.intro.startsWith("Моето въведение")).toBe(true);
        expect(merged.intro).toContain("Чудесна лятна салата");
        expect(merged.ingredientGroups[0].items[0]).toBe("1 яйце");
        expect(merged.ingredientGroups[0].items).toHaveLength(5);
        expect(merged.stepGroups[0].steps[0]).toEqual({ text: "Стъпка", image: "/a.jpg" });
        expect(merged.stepGroups[0].steps).toHaveLength(4);
        expect(merged.notes).toBe("Стара бележка\n\nНай-вкусна е със студено сирене.");
        expect(existing.ingredientGroups[0].items).toHaveLength(1);
    });
});

describe("parseMinutes", () => {
    it("reads Bulgarian durations", () => {
        expect(parseMinutes("30 мин")).toBe(30);
        expect(parseMinutes("30 минути")).toBe(30);
        expect(parseMinutes("1 час")).toBe(60);
        expect(parseMinutes("1 час и 30 минути")).toBe(90);
        expect(parseMinutes("2 часа")).toBe(120);
        expect(parseMinutes("1:15")).toBe(75);
        expect(parseMinutes("45")).toBe(45);
        expect(parseMinutes("")).toBeNull();
        expect(parseMinutes("по вкус")).toBeNull();
    });
});

describe("youtubeWatchUrl", () => {
    it("normalises embeds", () => {
        expect(youtubeWatchUrl("https://www.youtube.com/embed/dQw4w9WgXcQ?feature=oembed")).toBe(
            "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
        );
        expect(youtubeWatchUrl("https://example.com/x")).toBeNull();
    });
});

const WP_BODY = `<!-- wp:paragraph -->
<p>Меката баница е любима на цялото семейство. <a href="https://example.com/x">Вижте още</a></p>
<!-- /wp:paragraph -->

<!-- wp:image -->
<figure class="wp-block-image"><img src="https://cdn.example.com/uploads/2020/05/banitsa-300x200.jpg" alt="баница"/></figure>
<!-- /wp:image -->

<!-- wp:image -->
<figure class="wp-block-image"><img src="https://cdn.example.com/uploads/2020/05/testo.jpg" alt=""/></figure>
<!-- /wp:image -->

<p><strong>Нужните продукти:</strong></p>
<p><em>500 г готови кори</em></p>
<p><em>3 яйца</em></p>
<p><em>400 г сирене</em></p>

<p>Смесете яйцата със сиренето.<br>Намажете корите с мазнина.</p>
<figure class="wp-block-image"><img src="https://cdn.example.com/uploads/2020/05/banitsa.jpg"/></figure>
<p>Печете 40 минути на 180 градуса.</p>

<figure class="wp-block-embed is-type-video"><div class="wp-block-embed__wrapper">
<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ?feature=oembed"></iframe>
</div></figure>
<script>alert(1)</script>`;

describe("legacyToRecipe", () => {
    it("converts a WordPress-era body", () => {
        const r = legacyToRecipe({
            body: WP_BODY,
            ingredients: [],
            prepTime: "1 час",
            servings: "6 порции",
            image: "https://cdn.example.com/uploads/2020/05/banitsa.jpg",
        });
        expect(r).not.toBeNull();
        expect(r!.intro).toBe("Меката баница е любима на цялото семейство. Вижте още");
        expect(r!.ingredientGroups[0].items).toEqual(["500 г готови кори", "3 яйца", "400 г сирене"]);
        expect(r!.stepGroups[0].steps.map((s) => s.text)).toEqual([
            "Смесете яйцата със сиренето.",
            "Намажете корите с мазнина.",
            "Печете 40 минути на 180 градуса.",
        ]);
        // cover (banitsa.jpg, also as a -300x200 variant) is not duplicated anywhere
        const all = JSON.stringify(r);
        expect(all).not.toContain("banitsa");
        expect(r!.photos).toEqual(["https://cdn.example.com/uploads/2020/05/testo.jpg"]);
        expect(r!.videoUrl).toBe("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
        expect(r!.prepMinutes).toBe(60);
        expect(r!.servings).toBe("6 порции");
        expect(all).not.toContain("alert");
    });

    it("prefers the structured ingredients field and accepts {text} items", () => {
        const r = legacyToRecipe({
            body: "<p>Вкусно.</p><p>Продукти</p><p><em>стар ред</em></p><p>Пригответе.</p>",
            ingredients: ["2 яйца", { text: "100 г брашно" }],
        });
        expect(r!.ingredientGroups[0].items).toEqual(["2 яйца", "100 г брашно"]);
        expect(r!.stepGroups[0].steps[0].text).toBe("Пригответе.");
    });

    it("handles lists under headings", () => {
        const r = legacyToRecipe({
            body: "<h3>Продукти</h3><ul><li>мляко</li><li>захар</li></ul><h3>Приготвяне</h3><ol><li>Сварете.</li><li>Охладете.</li></ol>",
        });
        expect(r!.ingredientGroups[0].items).toEqual(["мляко", "захар"]);
        expect(r!.stepGroups[0].steps.map((s) => s.text)).toEqual(["Сварете.", "Охладете."]);
    });

    it("returns null for an empty entry", () => {
        expect(legacyToRecipe({ body: "", ingredients: [] })).toBeNull();
        expect(legacyToRecipe({})).toBeNull();
    });
});

describe("legacyToRecipe with ingredients already moved out of the body", () => {
  it("keeps the method as steps and turns 'за крема:' into a group", async () => {
    const { legacyToRecipe } = await import("./parse");
    const r = legacyToRecipe({
      ingredients: [{ text: "2 яйца" }, { text: "за крема:" }, { text: "200 г маскарпоне" }],
      body: "<p><strong><em>Нужните продукти:</em></strong></p><p>Включете фурната на 180 градуса.</p><p>Разбийте яйцата.</p>",
    })!;
    expect(r.stepGroups[0].steps.map((s) => s.text)).toEqual(["Включете фурната на 180 градуса.", "Разбийте яйцата."]);
    expect(r.ingredientGroups).toEqual([
      { title: "", items: ["2 яйца"] },
      { title: "за крема", items: ["200 г маскарпоне"] },
    ]);
  });
});
