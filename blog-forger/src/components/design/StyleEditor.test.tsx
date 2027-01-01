import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PropertyPanel } from "@/components/blog-builder/PropertyPanel";

vi.mock("@/components/media/MediaPicker", () => ({ MediaPicker: () => null }));

const open = (onUpdate = vi.fn(), onDesignChange = vi.fn()) => {
  render(
    <PropertyPanel
      component={{ id: "a", type: "category-tags", props: {}, order: 0 } as never}
      onUpdate={onUpdate}
      onDelete={() => {}}
      styling={{ design: {}, onDesignChange, screen: "base", onScreenChange: () => {} }}
    />
  );
  fireEvent.click(screen.getByRole("tab", { name: "Style" }));
  fireEvent.click(screen.getByRole("button", { name: "Tags" }));
  return { onUpdate, onDesignChange };
};

describe("style tab", () => {
  it("writes a size preset to this block only", () => {
    const { onUpdate, onDesignChange } = open();
    fireEvent.click(screen.getByRole("button", { name: "2XL" }));
    expect(onUpdate.mock.calls[0][1].styles).toEqual({ chip: { base: { fontSize: 28 } } });
    expect(onDesignChange).not.toHaveBeenCalled();
  });

  it("writes to every block of the type or to the whole blog when chosen", () => {
    const { onUpdate, onDesignChange } = open();
    fireEvent.click(screen.getByRole("button", { name: "All like this" }));
    fireEvent.click(screen.getByRole("button", { name: "Text colour: Main" }));
    expect(onDesignChange).toHaveBeenLastCalledWith({ types: { "category-tags": { chip: { base: { color: "primary" } } } } });
    fireEvent.click(screen.getByRole("button", { name: "Whole blog" }));
    fireEvent.click(screen.getByRole("button", { name: "2XL" }));
    expect(onDesignChange).toHaveBeenLastCalledWith({ parts: { chip: { base: { fontSize: 28 } } } });
    expect(onUpdate).not.toHaveBeenCalled();
  });
});
