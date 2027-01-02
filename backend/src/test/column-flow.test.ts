import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ComponentPreview } from "@/render/ComponentPreview";

const layout = (props: Record<string, unknown>) => renderToStaticMarkup(createElement(ComponentPreview, {
    component: { id: "cols", type: "two-column-layout", order: 0, props: { leftContent: [], rightContent: [], ...props } } as never,
}));

test("columns use the space under the shorter one unless switched off", () => {
    assert.match(layout({}), /^<style>[\s\S]*data-bf-columns/);
    assert.doesNotMatch(layout({ flowUnderShorter: false }), /<script|<style/);
});
