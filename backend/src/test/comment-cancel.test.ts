import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// The component is client-side state; assert the cancel control is wired into the form header.
test("comment form has its own cancel-reply control, shown only while replying", () => {
    const src = readFileSync("src/render/PublicComments.tsx", "utf8");
    assert.match(src, /replyTo && \(\s*<button[^>]*onClick=\{\(\) => setReplyTo\(null\)\}[\s\S]*?cancelReply/);
});
