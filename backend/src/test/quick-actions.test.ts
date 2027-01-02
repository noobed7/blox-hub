import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { ready, makeTenant, closeDb } from "./setup";

let A: string;
let B: string;

before(async () => {
    await ready;
    A = await makeTenant("shortcuts-a@example.test");
    B = await makeTenant("shortcuts-b@example.test");
});
after(closeDb);

const makeTargets = async (tenant: string) => {
    const { collectionService } = await import("@/services/collectionService");
    const { pageService } = await import("@/services/pageService");
    const collection = await collectionService.createCollection(
        { name: "Post", namePlural: "Posts", fields: [] } as never,
        tenant
    );
    const page = await pageService.createPage({ title: "About", content: [], status: "draft" } as never, tenant);
    return { collectionId: collection.id, pageId: page.draft.id };
};

test("shortcuts are saved per tenant, reject foreign targets, drop deleted ones and reset", async () => {
    const { quickActionService } = await import("@/services/quickActionService");
    const { collectionService } = await import("@/services/collectionService");
    const { pageService } = await import("@/services/pageService");
    const a = await makeTargets(A);

    assert.deepEqual(await quickActionService.get(A), { actions: null });

    const actions = [
        { type: "view-site" as const },
        { type: "new-entry" as const, collectionId: a.collectionId },
        { type: "edit-page" as const, pageId: a.pageId },
    ];
    await quickActionService.update(actions, A);
    assert.deepEqual((await quickActionService.get(A)).actions, actions);
    assert.deepEqual(await quickActionService.get(B), { actions: null });

    for (const foreign of [actions[1], actions[2]]) {
        await assert.rejects(() => quickActionService.update([foreign], B), { name: "BadRequestError" });
    }

    await collectionService.deleteCollection(a.collectionId, A);
    await pageService.deletePage(a.pageId, A);
    assert.deepEqual((await quickActionService.get(A)).actions, [{ type: "view-site" }]);

    await quickActionService.update(null, A);
    assert.deepEqual(await quickActionService.get(A), { actions: null });
});

test("stored values that no longer validate are ignored", async () => {
    const { quickActionService } = await import("@/services/quickActionService");
    const { settingsRepository } = await import("@/repository/settingsRepository");
    await settingsRepository.upsert(B, {
        quickActions: [{ type: "link", url: "javascript:alert(1)" }, { type: "design" }, { type: "design" }] as never,
    });
    assert.deepEqual((await quickActionService.get(B)).actions, [{ type: "design" }]);
});

test("only listed destinations are accepted", async () => {
    const { updateQuickActionsSchema } = await import("@/types/quickActions");
    for (const actions of [
        [{ type: "link", url: "https://example.test" }],
        [{ type: "design", url: "https://example.test" }],
        [{ type: "new-entry", collectionId: "nope" }],
        [{ type: "design" }, { type: "design" }],
    ]) {
        assert.equal(updateQuickActionsSchema.safeParse({ actions }).success, false);
    }
});
