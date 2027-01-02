import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BlogComponent } from "@/components/blog-builder/types";
import { columns, renderBuilder, shape, sharedAuthor, text } from "./builderHarness";

vi.mock("@/components/layout/AdminLayout", () => ({
  AdminLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const column = (list: BlogComponent[], at: number, zone: "leftContent" | "rightContent") =>
  list[at].props[zone] as BlogComponent[];

/** The shared block's entry in the "Add" sheet. */
const sharedEntry = async () =>
  (await screen.findByText("Home author", { selector: "span.block" })).closest<HTMLElement>('[role="button"]')!;

describe("adding into a column by tapping", () => {
  it("adds a shared block, linked, to the chosen column", async () => {
    const ui = await renderBuilder({ content: [columns([], [text("c", "Gamma")])], shared: [sharedAuthor] });
    fireEvent.click(screen.getByRole("button", { name: "Add block to Main Content (70%)" }));
    expect(screen.getByText("Adding to the main column")).toBeTruthy();
    fireEvent.click(await sharedEntry());

    const saved = await ui.save();
    expect(column(saved.content, 0, "leftContent")).toMatchObject([
      { type: "author-bio", sharedId: "shared-author", props: sharedAuthor.props },
    ]);
    expect(saved.content).toHaveLength(1);
    // The badge is on the canvas.
    expect(within(ui.canvas()).getByText(/Shared - on 2 pages/)).toBeTruthy();
  });

  it("adds an ordinary block after the selected one in the same column", async () => {
    const ui = await renderBuilder({ content: [columns([text("a", "Alpha"), text("b", "Beta")])] });
    ui.select("a");
    fireEvent.click(screen.getByRole("button", { name: "Add block" }));
    fireEvent.click(screen.getByRole("button", { name: /Rich text content/ }));

    const left = column((await ui.save()).content, 0, "leftContent");
    expect(left.map((c) => c.id)).toEqual(["a", expect.any(String), "b"]);
  });

  it("makes a nested block shared and independent again", async () => {
    const ui = await renderBuilder({
      content: [columns([text("a", "Alpha", { sharedId: "shared-author" })])],
      shared: [{ ...sharedAuthor, type: "text-block", props: { content: "Alpha" } }],
    });
    ui.select("a");
    ui.press("Edit block");
    fireEvent.click(screen.getByRole("button", { name: /Make independent/ }));
    expect(column((await ui.save()).content, 0, "leftContent")[0].sharedId).toBeUndefined();
  });
});

describe("dragging on a computer", () => {
  const desktop = () => {
    const phone = window.matchMedia;
    window.matchMedia = (query) => ({ ...phone(query), matches: true });
    return () => {
      window.matchMedia = phone;
    };
  };

  /** jsdom has no layout, so give the drop targets places on screen. */
  const layOut = (rects: [Element, number, number, number, number][]) => {
    const spy = vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const [, x, y, width, height] = rects.find(([el]) => el === this) ?? [this, 0, 0, 0, 0];
      return { x, y, width, height, top: y, left: x, right: x + width, bottom: y + height, toJSON: () => ({}) };
    });
    return () => spy.mockRestore();
  };

  const drag = async (from: Element, to: [number, number], whileOver?: () => void) => {
    const at = (x: number, y: number) => ({ clientX: x, clientY: y, isPrimary: true, button: 0 });
    await act(async () => void fireEvent.pointerDown(from, at(5, 5)));
    await act(async () => void fireEvent.pointerMove(document, at(20, 20)));
    await act(async () => void fireEvent.pointerMove(document, at(...to)));
    whileOver?.();
    await act(async () => void fireEvent.pointerUp(document, at(...to)));
    // The sensor swallows clicks for a moment after a drag.
    await act(() => new Promise((done) => setTimeout(done, 100)));
  };

  it("drags a shared block from the palette into a column", async () => {
    const restore = desktop();
    // jsdom has no PointerEvent, which the drag sensor reads.
    vi.stubGlobal("PointerEvent", class extends MouseEvent { isPrimary = true; });
    const ui = await renderBuilder({ content: [columns([])], shared: [sharedAuthor] });
    const entry = await sharedEntry();
    const zone = screen.getByRole("button", { name: "Add block to Main Content (70%)" }).parentElement!;
    const restoreLayout = layOut([
      [entry, 0, 0, 100, 40],
      [ui.canvas().firstElementChild!.nextElementSibling!, 200, 0, 800, 800],
      [ui.block("cols"), 200, 0, 800, 400],
      [zone, 210, 10, 500, 300],
    ]);
    await drag(entry, [400, 100], () => {
      // The empty column is highlighted and shows where the block will go.
      expect(zone.hasAttribute("data-drop-column")).toBe(true);
      expect(zone.querySelector("[data-drop-marker]")).toBeTruthy();
      expect(ui.canvas().querySelectorAll("[data-drop-marker]")).toHaveLength(1);
    });
    expect(ui.canvas().querySelector("[data-drop-marker]")).toBeNull();
    restoreLayout();

    await waitFor(() => expect(within(ui.canvas()).getByText(/Shared - on 2 pages/)).toBeTruthy());
    const saved = await ui.save();
    expect(shape(saved.content)).toHaveLength(1);
    expect(column(saved.content, 0, "leftContent")).toMatchObject([{ sharedId: "shared-author" }]);
    restore();
  });

  it("drags a block from the page into a column and back out", async () => {
    const restore = desktop();
    vi.stubGlobal("PointerEvent", class extends MouseEvent { isPrimary = true; });
    const ui = await renderBuilder({ content: [text("top", "Top"), columns([])] });
    const page = () => ui.canvas().querySelector(":scope > div")!;
    // The handle shows on the block under the mouse.
    const grip = () => {
      fireEvent.mouseOver(ui.block("top"));
      return within(ui.block("top")).getByRole("button", { name: "Drag to reorder" });
    };
    const zone = () => screen.getByRole("button", { name: "Add block to Sidebar (30%)" }).parentElement!;

    let restoreLayout = layOut([
      [page(), 0, 0, 800, 900],
      [ui.block("top"), 0, 0, 800, 100],
      [ui.block("cols"), 0, 100, 800, 400],
      [zone(), 500, 110, 290, 300],
    ]);
    // The grip starts where the block is, so the pointer travels the same distance as the block.
    await drag(grip(), [600, 150]);
    restoreLayout();
    expect(shape((await ui.save()).content)).toEqual([{ cols: [[], ["top"]] }]);

    restoreLayout = layOut([
      [page(), 0, 0, 800, 900],
      [ui.block("cols"), 0, 0, 800, 400],
      [zone(), 500, 10, 290, 300],
      [ui.block("top"), 510, 20, 270, 100],
    ]);
    await drag(grip(), [100, 700], () => {
      // Below the columns, on the page.
      expect(ui.block("cols").querySelector(":scope > [data-drop-marker]")).toBeTruthy();
      expect(ui.canvas().querySelectorAll("[data-drop-marker]")).toHaveLength(1);
    });
    restoreLayout();
    expect(shape((await ui.save()).content)).toEqual([{ cols: [[], []] }, "top"]);
    restore();
  });

  it("shows no marker and changes nothing outside the page", async () => {
    const restore = desktop();
    vi.stubGlobal("PointerEvent", class extends MouseEvent { isPrimary = true; });
    const ui = await renderBuilder({ content: [text("a", "A"), text("b", "B")] });
    fireEvent.mouseOver(ui.block("a"));
    const grip = within(ui.block("a")).getByRole("button", { name: "Drag to reorder" });
    const restoreLayout = layOut([
      [ui.canvas().querySelector(":scope > div")!, 300, 0, 500, 900],
      [ui.block("a"), 300, 0, 500, 100],
      [ui.block("b"), 300, 100, 500, 100],
    ]);
    await drag(grip, [50, 300], () => expect(ui.canvas().querySelector("[data-drop-marker]")).toBeNull());
    restoreLayout();
    expect(shape((await ui.save()).content)).toEqual(["a", "b"]);
    restore();
  });
});

describe("Copy block", () => {
  const home = {
    id: "home",
    slug: "home",
    title: "Home",
    status: "draft",
    content: [columns([], [text("bio", "Nested on home")], "home-cols")],
  };

  it("offers blocks that sit inside columns and adds one into the chosen column", async () => {
    const ui = await renderBuilder({ content: [columns([text("a", "Alpha")])], otherPages: [home] });
    ui.select("a");
    fireEvent.click(screen.getByRole("button", { name: "Copy block" }));
    const dialog = within(await screen.findByRole("dialog"));
    fireEvent.click(await dialog.findByText("Home"));
    expect(dialog.getByText("Text Block (inside columns)")).toBeTruthy();
    // The layout itself is listed first, then the block in it.
    fireEvent.click(dialog.getAllByRole("button", { name: "Add to my page" })[1]);

    const left = column((await ui.save()).content, 0, "leftContent");
    expect(left.map((c) => c.props.content)).toEqual(["Alpha", "Nested on home"]);
    expect(left[1].id).not.toBe("bio");
  });
});
