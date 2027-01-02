import { describe, expect, it } from "vitest";
import { buildLivePreviewContext } from "./livePreview";
import type { BlogComponent } from "@/components/blog-builder/types";
import { isLeftOut } from "@/components/blog-builder/schema";

describe("buildLivePreviewContext", () => {
  it("leaves manual blocks alone on list templates", () => {
    const block = (id: string, type: string, props: Record<string, unknown>) =>
      ({ id, type, props, order: 0 }) as unknown as BlogComponent;
    const ctx = buildLivePreviewContext({
      collection: { slug: "c", name: "C", namePlural: "Cs", basePath: "c", categoryBasePath: "category", fields: [] } as never,
      entries: [],
      categories: [],
      components: [block("typed", "recipe-grid", { binding: { mode: "static" } }), block("auto", "recipe-grid", {})],
      implicit: true,
    });
    expect(Object.keys(ctx.results ?? {})).toEqual(["auto"]);
  });
});

describe("preview like the live page", () => {
  const collection = (slug: string) =>
    ({ slug, name: slug, namePlural: slug, basePath: slug, categoryBasePath: "category", fields: [] }) as never;
  const entry = (title: string, status = "published") =>
    ({ id: title, slug: title, title, excerpt: "", data: {}, categoryIds: [], publishedOn: null, status }) as never;
  const grid = (id: string, name?: string) =>
    ({ id, type: "recipe-grid", order: 0, props: { binding: { mode: "query", query: { collection: name } } } }) as unknown as BlogComponent;

  it("fills blocks of a second collection", () => {
    const ctx = buildLivePreviewContext({
      collection: collection("a"),
      entries: [entry("one"), entry("unfinished", "draft")],
      categories: [],
      others: [{ collection: collection("b"), entries: [entry("two")], categories: [] }],
      components: [grid("mine"), grid("theirs", "b")],
    });
    expect(ctx.results?.mine.entries.map((e) => e.title)).toEqual(["one"]);
    expect(ctx.results?.theirs.entries.map((e) => e.title)).toEqual(["two"]);
    expect(ctx.results?.theirs.basePath).toBe("b");
  });

  it("knows the category page, so blocks hidden there are left out", () => {
    const ctx = buildLivePreviewContext({
      collection: collection("a"),
      entries: [],
      categories: [{ id: "c", slug: "soups", name: "Soups" } as never],
      components: [],
      pageCategory: "soups",
    });
    expect(ctx.category?.name).toBe("Soups");
    expect(isLeftOut({ hideOnCategory: true }, ctx)).toBe(true);
    expect(isLeftOut({ hideOnCategory: true }, { ...ctx, category: undefined })).toBe(false);
  });
});
