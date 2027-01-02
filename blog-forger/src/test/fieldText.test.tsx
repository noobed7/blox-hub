import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { CommaInput, listItemFieldsFor } from "@/components/collections/fieldText";

const Harness = () => {
  const [values, setValues] = useState<string[]>([]);
  return (
    <>
      <CommaInput aria-label="options" values={values} onChange={setValues} />
      <output>{values.join("|")}</output>
    </>
  );
};

it("keeps commas and spaces while typing", () => {
  render(<Harness />);
  const input = screen.getByLabelText("options") as HTMLInputElement;
  for (const text of ["Very", "Very ", "Very hard,", "Very hard, ", "Very hard, Easy"]) {
    fireEvent.change(input, { target: { value: text } });
    expect(input.value).toBe(text);
  }
  expect(screen.getByRole("status").textContent).toBe("Very hard|Easy");
});

it("keeps the key of a saved list item field when it is renamed", () => {
  const saved = [
    { key: "name", label: "Name", type: "text" as const },
    { key: "qty", label: "Qty", type: "number" as const },
  ];
  expect(listItemFieldsFor(["Title", "Qty", "Бележка"], saved)).toEqual([
    { key: "name", label: "Title", type: "text" },
    { key: "qty", label: "Qty", type: "number" },
    { key: "item_3", label: "Бележка", type: "text" },
  ]);
  expect(listItemFieldsFor(["Qty"], saved)).toEqual([saved[1]]);
});
