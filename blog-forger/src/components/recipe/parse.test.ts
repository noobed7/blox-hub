import { describe, it, expect } from "vitest";
import {
    headingSection,
    mergeSplitIntoRecipe,
    splitIngredientLines,
    splitRecipeText,
    splitSteps,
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
