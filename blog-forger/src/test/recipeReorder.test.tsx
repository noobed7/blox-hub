import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { RecipeEditor } from "@/components/recipe/RecipeEditor";
import type { Recipe } from "@/lib/recipe";

it("reorders ingredients, groups and photos", () => {
  let latest: Recipe | undefined;
  const Harness = () => {
    const [value, setValue] = useState<unknown>({
      ingredientGroups: [
        { title: "Dough", items: ["flour", "water"] },
        { title: "Sauce", items: ["salt"] },
      ],
      stepGroups: [
        { title: "One", steps: [{ text: "a" }] },
        { title: "Two", steps: [{ text: "b" }] },
      ],
      photos: ["/1.jpg", "/2.jpg"],
    });
    return (
      <RecipeEditor
        value={value}
        onChange={(r) => {
          latest = r;
          setValue(r);
        }}
        onPickImage={() => {}}
      />
    );
  };
  render(<Harness />);
  const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

  press("Move ingredient 2 up");
  press("Move ingredient group 1 down");
  press("Move step group 2 up");
  press("Move photo 1 down");

  expect(latest!.ingredientGroups.map((g) => g.items)).toEqual([["salt"], ["water", "flour"]]);
  expect(latest!.stepGroups.map((g) => g.title)).toEqual(["Two", "One"]);
  expect(latest!.photos).toEqual(["/2.jpg", "/1.jpg"]);
});
