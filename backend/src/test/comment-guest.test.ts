import { test } from "node:test";
import assert from "node:assert/strict";
import { createCommentSchema } from "@/types/comment";

const comment = { pageId: "3f2b8a54-1111-4222-8333-944455556666", author: "bo", content: "hi" };

test("a guest may comment without an email, but a wrong one is refused", () => {
    assert.equal(createCommentSchema.parse(comment).email, "");
    assert.equal(createCommentSchema.parse({ ...comment, email: "  " }).email, "");
    assert.equal(createCommentSchema.parse({ ...comment, email: "bo@example.com" }).email, "bo@example.com");
    assert.equal(createCommentSchema.safeParse({ ...comment, email: "not-an-email" }).success, false);
});
