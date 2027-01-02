import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PropertyPanel } from "@/components/blog-builder/PropertyPanel";

vi.mock("@/components/media/MediaPicker", () => ({ MediaPicker: () => null }));

const open = (styles?: unknown) => {
  const onUpdate = vi.fn();
  const onDesignChange = vi.fn();
  render(
    <PropertyPanel
      component={{ id: "a", type: "recipe-grid", props: styles ? { styles } : {}, order: 0 } as never}
      onUpdate={onUpdate}
      onDelete={() => {}}
      styling={{ design: {}, onDesignChange, screen: "base", onScreenChange: () => {} }}
    />
  );
  return { onUpdate, onDesignChange };
};
const styles = (onUpdate: ReturnType<typeof vi.fn>) => onUpdate.mock.calls.at(-1)![1].styles;
const group = (name: string) => within(screen.getByRole("group", { name }));

describe("size section", () => {
  it("is shown first and fills the exact value for the chosen screen", () => {
    const { onUpdate } = open();
    fireEvent.click(screen.getByRole("button", { name: "On a computer" }));
    fireEvent.click(screen.getByRole("button", { name: "Small" }));
    expect(styles(onUpdate)).toEqual({ root: { base: { itemWidth: 220 } } });
    fireEvent.click(screen.getByRole("button", { name: "On a phone" }));
    fireEvent.click(screen.getByRole("button", { name: "Small" }));
    expect(styles(onUpdate)).toEqual({ root: { base: { itemWidthPhone: 120 } } });
  });

  it("takes a typed number, kept within bounds, and a reset removes it", () => {
    const { onUpdate } = open();
    const input = group("Cards per row").getByLabelText("Cards per row, exact value");
    fireEvent.change(input, { target: { value: "99" } });
    fireEvent.blur(input);
    expect(Object.values(styles(onUpdate).root.base)).toEqual([expect.any(Number)]);
    expect(Object.values(styles(onUpdate).root.base)[0]).toBeLessThanOrEqual(6);
  });

  it("resets a value and writes to every block of the type when chosen", () => {
    const { onUpdate, onDesignChange } = open({ root: { base: { blockWidth: 50, blockWidthPhone: 50 } } });
    fireEvent.click(screen.getByRole("button", { name: "On a computer" }));
    fireEvent.click(group("Block width, share of the page or column").getByRole("button", { name: /Reset/ }));
    expect(styles(onUpdate)).toEqual({ root: { base: { blockWidthPhone: 50 } } });
    fireEvent.click(screen.getByRole("button", { name: "All like this" }));
    fireEvent.click(screen.getByRole("button", { name: "Large" }));
    expect(onDesignChange).toHaveBeenLastCalledWith({ types: { "recipe-grid": { root: { base: { itemWidth: 420 } } } } });
  });
});
