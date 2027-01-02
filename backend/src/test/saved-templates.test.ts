import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { ready, makeTenant, closeDb } from "./setup";

let A: string;
let B: string;

before(async () => {
    await ready;
    A = await makeTenant("ta@example.test");
    B = await makeTenant("tb@example.test");
});
after(closeDb);

const text = (id: string, extra: object = {}) => ({
    id, type: "text-block" as const, order: 0, props: { content: id }, ...extra,
});

test("templates are kept per blog, updated and deleted only by their owner", async () => {
    const { savedTemplateService, createTemplateSchema } = await import("@/services/savedTemplateService");
    const saved = await savedTemplateService.create({ name: "Landing", components: [text("a")] }, A);

    assert.deepEqual((await savedTemplateService.list(A)).map((t) => t.name), ["Landing"]);
    assert.deepEqual(await savedTemplateService.list(B), []);
    await assert.rejects(savedTemplateService.update(saved.id, { components: [text("x")] }, B), /not found/);
    await assert.rejects(savedTemplateService.delete(saved.id, B), /not found/);

    const updated = await savedTemplateService.update(saved.id, { components: [text("b")] }, A);
    assert.equal(updated.components[0].id, "b");
    await savedTemplateService.delete(saved.id, A);
    assert.deepEqual(await savedTemplateService.list(A), []);

    // Content is validated: ids end up in CSS, unknown block types cannot render.
    for (const components of [[], [text("a{}")], [{ ...text("a"), type: "script" }]]) {
        assert.equal(createTemplateSchema.safeParse({ name: "T", components }).success, false);
    }
    const foreign = text("s", { sharedId: crypto.randomUUID() });
    await assert.rejects(savedTemplateService.create({ name: "T", components: [foreign] }, A), /shared block/);
});
