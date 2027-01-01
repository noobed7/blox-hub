import { describe, expect, it } from "vitest";
import { buildLivePreviewContext } from "./livePreview";
import type { BlogComponent } from "@/components/blog-builder/types";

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
