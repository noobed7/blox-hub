import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ComponentPreview } from "@/render/ComponentPreview";
import { blockParts, compileStyles, stylesError, BLOCK_PARTS, SIZE_PRESETS, isValidValue } from "@/render/style";
import { transformContent } from "@/data-migrations/stored-blocks";
import { blockSizes } from "@/data-migrations/block-sizes";

const block = (base: Record<string, unknown>, type = "recipe-grid") => [{ id: "a", type, styles: { root: { base } } }];

test("phone and computer sizes are separate rules and never reach the other screen", () => {
    const blocks = block({ itemWidth: 300, itemWidthPhone: 160, perRow: 4, perRowPhone: 2, gap: 8, blockWidth: 70 });
    const css = compileStyles(null, blocks);
    const phone = /@media \(max-width:767\.98px\)\{([^\n]*)\}/.exec(css)![1];
    const computer = /@media \(min-width:768px\)\{([^\n]*)\}/.exec(css)![1];
    assert.match(phone, /--bf-item:160px/);
    assert.match(phone, /--bf-row:2/);
    assert.doesNotMatch(phone, /300px|width:70%/);
    assert.match(computer, /--bf-item:300px;--bf-gap:8px;--bf-row:4;width:70%;margin-left:auto;margin-right:auto/);
    assert.doesNotMatch(compileStyles(null, blocks, "phone"), /300px|70%|@media/);
    assert.doesNotMatch(compileStyles(null, blocks, "wide"), /160px|@media/);
});

test("a share of the block lifts the default size limit, and a picture height replaces the shape", () => {
    const css = compileStyles(null, block({ imageWidth: 45, imageHeight: 300, ratio: 1.5 }, "image-block"), "wide");
    assert.match(css, /--bf-ratio:1\.5/);
    assert.match(css, /--bf-img-w:45%;--bf-item:4000px;--bf-h:300px;--bf-ratio:auto/);
});

test("sizes are bounded numbers; anything else is rejected and left out", () => {
    for (const [prop, value] of [["imageWidth", 101], ["itemWidth", 5000], ["perRow", 0], ["blockWidth", "50%"], ["ratio", 9]] as const) {
        assert.equal(isValidValue(prop, value), false, `${prop}=${value}`);
    }
    assert.equal(compileStyles(null, block({ itemWidth: "1px;}body{", gap: -1 })), "");
    assert.match(stylesError(blockParts("divider"), { root: { base: { itemWidth: 300 } } })!, /not a setting/);
});

test("every size button fills a value its block accepts", () => {
    for (const [type, { prop, computer, phone }] of Object.entries(SIZE_PRESETS)) {
        const root = blockParts(type)[0];
        assert.ok(root.props.includes(prop) && root.props.includes(`${prop}Phone`), type);
        for (const value of computer) assert.ok(isValidValue(prop, value), `${type} ${value}`);
        for (const value of phone) assert.ok(isValidValue(`${prop}Phone`, value), `${type} ${value}`);
    }
    for (const type of Object.keys(BLOCK_PARTS)) {
        assert.equal(blockParts(type)[0].props.includes("blockWidth"), type !== "spacer", type);
    }
});

test("card grids and pictures read the size variables on the public page", () => {
    const html = (type: string, props: Record<string, unknown>) =>
        renderToStaticMarkup(createElement(ComponentPreview, { component: { id: "a", type, props, order: 0 } as never }));
    for (const type of ["category-cards", "recipe-grid", "image-gallery"]) {
        assert.match(html(type, {}), /repeat\(var\(--bf-row,\d\),minmax\(0,var\(--bf-item,\d+px\)\)\)/, type);
    }
    assert.match(html("image-block", { src: "/a.jpg" }), /max-w-\[var\(--bf-item,28rem\)\]/);
});

const migrate = (type: string, props: Record<string, unknown>) => blockSizes({ type, props })?.props;
const base = (values: Record<string, unknown>) => ({ root: { base: values } });

test("old size, shape and column settings move to the block's style; defaults are dropped", () => {
    assert.deepEqual(migrate("recipe-grid", { columns: 3, imageShape: "default", showImage: true }), { showImage: true });
    assert.deepEqual(migrate("recipe-grid", { columns: 4, imageShape: "square" }), { styles: base({ perRow: 4, perRowPhone: 2, ratio: 1 }) });
    assert.deepEqual(migrate("category-cards", { columns: 1 }), { labelStyle: "corner", styles: base({ perRow: 1, perRowPhone: 1, ratio: 1 }) });
    assert.deepEqual(migrate("image-gallery", { columns: 4 }), {});
    assert.deepEqual(migrate("image-block", { size: "small" }), { styles: base({ itemWidth: 320, itemWidthPhone: 320 }) });
    assert.deepEqual(migrate("image-block", { size: "medium" }), {});
    assert.deepEqual(migrate("author-bio", { imageSize: "xl", imageShape: "square" }), {
        styles: base({ itemWidth: 144, itemWidthPhone: 144, photoShape: "sharp" }),
    });
    assert.deepEqual(migrate("header", { logoSize: "sm" }), { styles: base({ imageHeight: 24, imageHeightPhone: 24 }) });
    assert.equal(migrate("ingredients-list", { columns: 2 }), undefined);
});

test("the size migration keeps existing styles, reaches columns and is idempotent", () => {
    const content = [{
        id: "cols", type: "two-column-layout", order: 0,
        props: { leftContent: [{ id: "g", type: "recipe-grid", order: 0, props: { columns: 2, styles: { root: { base: { perRow: 5 } }, title: { base: { fontSize: 20 } } } } }] },
    }];
    const once = transformContent(content)!;
    const grid = (once[0] as { props: { leftContent: { props: Record<string, unknown> }[] } }).props.leftContent[0].props;
    assert.deepEqual(grid, { styles: { root: { base: { perRow: 5 } }, title: { base: { fontSize: 20 } } } });
    assert.equal(transformContent(once), null);
});
