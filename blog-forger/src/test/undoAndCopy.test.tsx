import { describe, expect, it } from "vitest";
import { cloneBlocks, locate, removeBlock, restoreBlock, insertBlock } from "@/components/blog-builder/tree";
import { columns, shape, text } from "./builderHarness";

describe("undoing a delete", () => {
  it("puts only that block back and keeps what was done since", () => {
    const tree = [text("a", "A"), text("b", "B"), columns([text("l1", "1"), text("l2", "2")])];
    const at = locate(tree, "l2")!;
    const later = insertBlock(removeBlock(tree, "l2"), text("c", "C"), null);
    expect(shape(restoreBlock(later, at))).toEqual(["a", "b", { cols: [["l1", "l2"], []] }, "c"]);
    // A second tap does not add it twice.
    expect(shape(restoreBlock(tree, at))).toEqual(shape(tree));
  });

  it("puts it on the page when its column is gone", () => {
    const tree = [columns([text("l1", "1")])];
    const at = locate(tree, "l1")!;
    expect(shape(restoreBlock(removeBlock(tree, "cols"), at))).toEqual(["l1"]);
  });
});

describe("copying blocks", () => {
  it("points a copied pagination control at the copied list", () => {
    const list = { id: "list", type: "recipe-grid" as const, order: 0, props: {} };
    const pager = {
      id: "pager",
      type: "pagination" as const,
      order: 1,
      props: { binding: { mode: "query", query: { target: "list" } } },
    };
    let n = 0;
    const [layout] = cloneBlocks([columns([list, pager])], (type) => `${type}-${n++}`);
    const [newList, newPager] = layout.props.leftContent as { id: string; props: { binding?: unknown } }[];
    expect(newList.id).not.toBe("list");
    expect(newPager.props.binding).toEqual({ mode: "query", query: { target: newList.id } });
    expect(pager.props.binding.query.target).toBe("list");
  });
});
