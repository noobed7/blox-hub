import { cleanup, fireEvent, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { columns, renderBuilder, text } from "./builderHarness";

vi.mock("@/components/layout/AdminLayout", () => ({
  AdminLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("block actions", () => {
  it("are shown once: for the selected block, else the innermost one under the mouse", async () => {
    const ui = await renderBuilder({ content: [text("a", "A"), columns([text("l", "L")])] });
    const bars = () => within(ui.canvas()).queryAllByRole("toolbar");
    const owners = () => bars().map((bar) => bar.closest("[data-block-id]")!.getAttribute("data-block-id"));
    const handles = () => within(ui.canvas()).queryAllByRole("button", { name: "Drag to reorder" });

    expect(bars()).toHaveLength(0);
    expect(handles()).toHaveLength(0);
    fireEvent.mouseOver(ui.block("l"));
    expect(owners()).toEqual(["l"]);
    expect(handles()).toHaveLength(1);
    fireEvent.mouseOver(ui.block("cols"));
    expect(owners()).toEqual(["cols"]);

    ui.select("a");
    fireEvent.mouseOver(ui.block("l"));
    expect(owners()).toEqual(["a"]);
    expect(bars()[0].getAttribute("aria-label")).toBe("Text Block actions");
    // The bar floats from an anchor without height, so the page never shifts.
    expect(bars()[0].className).toContain("absolute");
    expect(bars()[0].parentElement!.className).toContain("h-0");
  });
});
