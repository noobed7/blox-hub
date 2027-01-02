import { describe, expect, it } from "vitest";
import { nestCategories } from "@/lib/categories";
import { buildLivePreviewContext } from "@/lib/livePreview";

const category = (id: string, parentId: string | null = null) => ({
  id, parentId, collectionId: null, name: id, slug: id, description: null, image: null, createdAt: "",
});
const cats = [category("cold", "soups"), category("soups"), category("sweets")];

describe("subcategories", () => {
  it("lists each category followed by its subcategories", () => {
    expect(nestCategories(cats).map((c) => [c.id, c.depth])).toEqual([["soups", 0], ["cold", 1], ["sweets", 0]]);
    expect(nestCategories([cats[0]]).map((c) => c.depth)).toEqual([0]);
  });

  it("previews a parent with its subcategories' entries and top-level tiles only", () => {
    const grid = (id: string, type: string, query: object) => ({ id, type, order: 0, props: { binding: { mode: "query", query } } });
    const { results } = buildLivePreviewContext({
      collection: { slug: "c", name: "C", namePlural: "Cs", basePath: "c", categoryBasePath: "category", fields: [] } as never,
      entries: [{ id: "e", slug: "e", title: "E", data: {}, categoryIds: ["cold"], publishedOn: null } as never],
      categories: cats,
      components: [
        grid("list", "recipe-grid", { category: "soups" }),
        grid("top", "category-tags", {}),
        grid("all", "category-tags", { includeSubcategories: true }),
      ] as never,
    });
    expect(results!.list.entries).toHaveLength(1);
    expect(results!.top.categories.map((c) => c.id)).toEqual(["soups", "sweets"]);
    expect(results!.all.categories).toHaveLength(3);
  });
});
