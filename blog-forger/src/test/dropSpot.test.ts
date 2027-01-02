import { describe, expect, it } from "vitest";
import { dropSpot, moveBlock } from "@/components/blog-builder/tree";
import { columns, shape, text } from "./builderHarness";

const tree = [text("a", "A"), text("b", "B"), columns([text("c", "C"), text("d", "D")])];
// Each block is 100 high, stacked; c and d sit inside the columns.
const tops: Record<string, number> = { a: 0, b: 100, cols: 200, c: 210, d: 310 };
const rectOf = (id: string) => ({ top: tops[id], height: 100 });
const main = { parentId: "cols", zone: "leftContent" as const };

describe("where a dragged block lands", () => {
  it("is before the block whose upper half the pointer is on, else after it", () => {
    expect(dropSpot(tree, null, "new", 40, rectOf)).toMatchObject({ index: 0, beforeId: "a" });
    expect(dropSpot(tree, null, "new", 60, rectOf)).toMatchObject({ index: 1, beforeId: "b" });
    expect(dropSpot(tree, null, "new", 999, rectOf)).toMatchObject({ index: 3, beforeId: null, afterId: "cols" });
  });

  it("works the same inside a column, including an empty one", () => {
    expect(dropSpot(tree, main, "new", 370, rectOf)).toMatchObject({ place: main, index: 2, afterId: "d" });
    const sidebar = { parentId: "cols", zone: "rightContent" as const };
    expect(dropSpot(tree, sidebar, "new", 300, rectOf)).toEqual({ place: sidebar, index: 0, beforeId: null, afterId: null });
  });

  it("does not count the dragged block, so moving lands where the marker is", () => {
    const spot = dropSpot(tree, null, "a", 180, rectOf);
    expect(spot).toMatchObject({ index: 1, beforeId: "cols" });
    expect(shape(moveBlock(tree, "a", spot.place, spot.index))).toEqual(["b", "a", { cols: [["c", "d"], []] }]);
    const inside = dropSpot(tree, main, "a", 320, rectOf);
    expect(inside.beforeId).toBe("d");
    expect(shape(moveBlock(tree, "a", inside.place, inside.index))).toEqual(["b", { cols: [["c", "a", "d"], []] }]);
  });
});
