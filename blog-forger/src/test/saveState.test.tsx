import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderBuilder, text } from "./builderHarness";

vi.mock("@/components/layout/AdminLayout", () => ({
  AdminLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const addBlock = () => {
  fireEvent.click(screen.getByRole("button", { name: "Add block" }));
  fireEvent.click(screen.getByRole("button", { name: /Rich text content/ }));
};

/** Long enough for the page query to be told about the saved page. */
const settle = () => act(() => new Promise((done) => setTimeout(done, 50)));

describe.each(["Save", "Publish"])("%s", (action) => {
  const press = () => fireEvent.click(screen.getAllByRole("button", { name: new RegExp(`^${action}`) }).at(-1)!);
  const saved = () => screen.findByText(action === "Save" ? /Draft saved/ : "Page published");

  it("leaves nothing unsaved", async () => {
    const ui = await renderBuilder({ content: [text("a", "Alpha")] });
    addBlock();
    expect(screen.getByText("Unsaved changes")).toBeTruthy();

    press();
    await waitFor(() => expect(ui.requests).toHaveLength(1));
    await settle();
    expect(screen.queryByText("Unsaved changes")).toBeNull();
  });

  it("keeps a change made while saving, and says it is unsaved", async () => {
    let answer!: () => void;
    const ui = await renderBuilder({ content: [text("a", "Alpha")], hold: new Promise<void>((done) => (answer = done)) });
    addBlock();
    press();
    await waitFor(() => expect(ui.requests).toHaveLength(1));

    addBlock();
    await act(async () => answer());
    await settle();
    expect(ui.canvas().querySelectorAll("[data-block-id]")).toHaveLength(3);
    expect(screen.getByText("Unsaved changes")).toBeTruthy();
  });
});

describe("unsaved edits", () => {
  it("survive the page being fetched again", async () => {
    const ui = await renderBuilder({ content: [text("a", "Alpha")] });
    addBlock();
    // Someone saves the page elsewhere; coming back to the tab refetches it.
    ui.server.content = [text("a", "Changed elsewhere")];
    await act(async () => {
      window.dispatchEvent(new Event("visibilitychange"));
    });
    await settle();
    expect(ui.canvas().querySelectorAll("[data-block-id]")).toHaveLength(2);
  });
});
