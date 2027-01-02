import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { ready, makeTenant, closeDb } from "./setup";

let T: string;
let pageId: string;

before(async () => {
    await ready;
    T = await makeTenant("replies@example.test");
    const { pageService } = await import("@/services/pageService");
    pageId = (await pageService.createPage({ title: "Post", content: [], status: "published" } as never, T)).published!.id;
    const { settingsRepository } = await import("@/repository/settingsRepository");
    await settingsRepository.upsert(T, { requireApproval: true, requirePreviousApproval: false });
});
after(closeDb);

test("a visitor's reply waits in Pending, is counted, and can be approved; admin replies are not counted", async () => {
    const { commentService } = await import("@/services/commentService");
    const send = (author: string, parentId?: string) =>
        commentService.submitPublicComment(
            { pageId, author, email: `${author}@example.test`, content: "hi", parentId } as never,
            T
        );
    const top = await send("ann");
    await commentService.approveComment(top.id, T);
    const reply = await send("bo", top.id);
    await commentService.createAdminReply(top.id, { content: "thanks" }, T);

    const pending = await commentService.listComments(T, 1, 20, "pending");
    assert.equal(pending.counts.pending, 1);
    assert.equal(pending.counts.approved, 1, "the admin reply is not a visitor comment");
    assert.deepEqual(pending.comments.map((c) => c.id), [top.id]);
    const replies = pending.comments[0].replies;
    assert.deepEqual(replies.map((r) => [r.author, r.isAdmin]), [["bo", false], ["Admin", true]]);
    assert.equal((await commentService.listComments(T, 1, 20, "spam")).total, 0);

    await commentService.approveComment(reply.id, T);
    assert.equal((await commentService.listComments(T, 1, 20, "pending")).total, 0);
    assert.equal((await commentService.listComments(T, 1, 20)).counts.approved, 2);
});
