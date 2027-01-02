import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderBuilder, text } from "./builderHarness";

vi.mock("@/components/layout/AdminLayout", () => ({
  AdminLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const addBlock = () => {
  fireEvent.click(screen.getByRole("button", { name: "Add block" }));
  fireEvent.click(screen.getByRole("button", { name: /Rich text content/ }));
};

describe("the builder", () => {
  it("asks before New throws away unsaved blocks, and before a reload", async () => {
    const ui = await renderBuilder({ content: [text("a", "Alpha")] });
    const reload = () => {
      const e = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(e);
      return e.defaultPrevented;
    };
    expect(reload()).toBe(false);
    addBlock();
    expect(reload()).toBe(true);

    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "New" }));
    });
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(ui.canvas().querySelectorAll("[data-block-id]")).toHaveLength(2);
  });
});
