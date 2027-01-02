import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { columns, renderBuilder, shape, text } from "./builderHarness";

vi.mock("@/components/layout/AdminLayout", () => ({
  AdminLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const content = () => [text("top", "Top"), columns([text("a", "Alpha"), text("b", "Beta")], [text("c", "Gamma")])];

describe("a block inside a column, on a phone", () => {
  it("gets the same action bar as a block on the page", async () => {
    const ui = await renderBuilder({ content: content() });
    ui.select("a");
    const bar = within(ui.toolbar());
    for (const name of ["Move up", "Move down", "Move to another column", "Edit block", "Duplicate block", "Delete block"]) {
      expect(bar.getByRole("button", { name })).toBeTruthy();
    }
    expect(bar.getByRole("button", { name: "Move up" })).toBeDisabled();
  });

  it("moves within its column, to the other column and out of the columns", async () => {
    const ui = await renderBuilder({ content: content() });
    ui.select("a");
    ui.press("Move down");
    expect(shape((await ui.save()).content)).toEqual(["top", { cols: [["b", "a"], ["c"]] }]);

    await ui.moveTo("To the sidebar");
    expect(shape((await ui.save()).content)).toEqual(["top", { cols: [["b"], ["c", "a"]] }]);

    await ui.moveTo("Out of the columns");
    expect(shape((await ui.save()).content)).toEqual(["top", { cols: [["b"], ["c"]] }, "a"]);

    await ui.moveTo("To the main column");
    const saved = await ui.save();
    expect(shape(saved.content)).toEqual(["top", { cols: [["b", "a"], ["c"]] }]);
    expect((saved.content[1].props.leftContent as { order: number }[]).map((c) => c.order)).toEqual([0, 1]);
  });

  it("is duplicated next to itself and deleted", async () => {
    const ui = await renderBuilder({ content: content() });
    ui.select("c");
    ui.press("Duplicate block");
    const [left, right] = (shape((await ui.save()).content)[1] as { cols: string[][] }).cols;
    expect(left).toEqual(["a", "b"]);
    expect(right).toHaveLength(2);

    ui.select("c");
    ui.press("Delete block");
    expect((shape((await ui.save()).content)[1] as { cols: string[][] }).cols[1]).toEqual([right[1]]);
  });

  it("opens the editing panel with content, style and sharing", async () => {
    const ui = await renderBuilder({ content: content() });
    ui.select("b");
    ui.press("Edit block");
    const panel = within(screen.getByRole("dialog", { name: "Edit block" }));
    expect(panel.getByRole("tab", { name: "Content" })).toBeTruthy();
    expect(panel.getByRole("tab", { name: "Style" })).toBeTruthy();
    expect(panel.getByRole("button", { name: "Make shared" })).toBeTruthy();
    fireEvent.click(panel.getByRole("button", { name: "Done" }));
  });

  it("does not offer to put a two-column layout inside a column", async () => {
    const ui = await renderBuilder({ content: [...content(), columns([], [], "cols2")] });
    fireEvent.click(ui.block("cols2").querySelector("[data-bf-id]")!);
    expect(within(ui.toolbar()).queryByRole("button", { name: "Move to another column" })).toBeNull();
  });
});
