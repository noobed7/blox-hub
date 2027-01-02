import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { ready, makeTenant, closeDb } from "./setup";

let T: string;
let OTHER: string;
let pageId: string;

before(async () => {
    await ready;
    T = await makeTenant("helpful-a@example.test");
    OTHER = await makeTenant("helpful-b@example.test");
    const { pageService } = await import("@/services/pageService");
    pageId = (await pageService.createPage({ title: "P", content: [], status: "published" } as never, T)).published!.id;
    const { settingsRepository } = await import("@/repository/settingsRepository");
    await settingsRepository.upsert(T, { requireApproval: false, requirePreviousApproval: false });
});
after(closeDb);

test("helpful: one per browser, undoable, approved comments only, tenant isolated", async () => {
    const { commentService: s } = await import("@/services/commentService");
    const { NotFoundError } = await import("@/lib/errors");
    const a = "11111111-1111-4111-8111-111111111111";
    const b = "22222222-2222-4222-8222-222222222222";
    const say = (content: string, parentId?: string) =>
        s.submitPublicComment({ pageId, author: "Ann", email: "ann@example.test", content, parentId }, T);
    const first = await say("first");
    const second = await say("second");
    const reply = await s.createAdminReply(second.id, { content: "re" }, T);

    assert.deepEqual(await s.setHelpful(second.id, T, a, true), { count: 1, helpful: true });
    assert.equal((await s.setHelpful(second.id, T, a, true)).count, 1, "the same browser counts once");
    assert.equal((await s.setHelpful(second.id, T, b, true)).count, 2);
    assert.equal((await s.setHelpful(reply.id, T, a, true)).count, 1);

    const tree = await s.listPublicComments(pageId, T, undefined, a);
    assert.deepEqual(tree.map((c) => [c.content, c.helpful, c.helpfulByMe]), [["first", 0, false], ["second", 2, true]], "order unchanged");
    assert.deepEqual([tree[1].replies[0].helpful, tree[1].replies[0].helpfulByMe], [1, true]);
    assert.equal((await s.listPublicComments(pageId, T))[1].helpfulByMe, false);
    const admin = (await s.listComments(T, 1, 20)).comments.find((c) => c.id === second.id)!;
    assert.deepEqual([admin.helpful, admin.replies[0].helpful], [2, 1]);

    assert.deepEqual(await s.setHelpful(second.id, T, a, false), { count: 1, helpful: false });

    await assert.rejects(s.setHelpful(first.id, OTHER, a, true), NotFoundError);
    await s.updateStatus(second.id, T, "pending");
    await assert.rejects(s.setHelpful(second.id, T, a, true), NotFoundError);
    await assert.rejects(s.setHelpful(reply.id, T, b, true), NotFoundError, "its thread is hidden");
    await s.updateStatus(first.id, T, "spam");
    await assert.rejects(s.setHelpful(first.id, T, a, true), NotFoundError);
    // Votes go with the comment.
    await s.deleteComment(second.id, T);
});
