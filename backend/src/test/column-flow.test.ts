import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ComponentPreview } from "@/render/ComponentPreview";
import { flowScript } from "@/render/style";

const layout = (props: Record<string, unknown>) => renderToStaticMarkup(createElement(ComponentPreview, {
    component: { id: "cols", type: "two-column-layout", order: 0, props: { leftContent: [], rightContent: [], ...props } } as never,
}));

test("columns use the space under the shorter one unless switched off", () => {
    assert.match(layout({}), /data-bf-columns[\s\S]*<script>/);
    assert.doesNotMatch(layout({ flowUnderShorter: false }), /<script|<style/);
});

test("the inlined script stands on its own", () => {
    // It must not refer to anything from this module, only to the browser.
    assert.doesNotThrow(() => new Function(flowScript));
    assert.doesNotMatch(flowScript, /FLOW_CSS|LONG|_interop|import/);
});
