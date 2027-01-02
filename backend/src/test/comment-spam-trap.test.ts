import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { ready, makeTenant, closeDb, testDb } from "./setup";
import * as schema from "@/db/index";
import { COMMENT_MIN_FILL_MS, COMMENT_TRAP_FIELD } from "@/constants/commentSpamTrap";
import { isSuspectedBot, signCommentFormToken } from "@/lib/comment-spam-trap";

const HOST = "trap.example.test";
const SECRET = "x".repeat(40);
let T: string;
let pageId: string;

before(async () => {
    await ready;
    T = await makeTenant("trap@example.test");
    await testDb.insert(schema.tenantDomainsTable).values({ clientGuid: T, domain: HOST, status: "verified" });
    const { pageService } = await import("@/services/pageService");
    pageId = (await pageService.createPage({ title: "Post", content: [], status: "published" } as never, T)).published!.id;
    const { settingsRepository } = await import("@/repository/settingsRepository");
    await settingsRepository.upsert(T, { requireApproval: false, requirePreviousApproval: false });
});
after(closeDb);

test("only an empty trap and an old enough, genuine token pass", () => {
    const now = 1_000_000_000_000;
    const formToken = signCommentFormToken(T, SECRET, now);
    const later = now + COMMENT_MIN_FILL_MS;
    const check = (body: unknown, at = later, tenant = T) => isSuspectedBot(body, tenant, SECRET, at);

    assert.equal(check({ formToken, [COMMENT_TRAP_FIELD]: "" }), false);
    assert.equal(check({ formToken }, now + 30 * 24 * 3_600_000), false, "long-open page");
    assert.equal(check({ formToken }, later - 1), true, "too fast");
    assert.equal(check({ formToken, [COMMENT_TRAP_FIELD]: "x" }), true);
    assert.equal(check({}), true);
    assert.equal(check({ formToken: `${now - 60_000}.${formToken.split(".")[1]}` }), true, "forged time");
    assert.equal(check({ formToken: "junk" }), true);
    assert.equal(check({ formToken }, later, "another-tenant"), true);
});

test("a caught bot is answered like a person and stored as spam; a person is not affected", async () => {
    const { GET, POST } = await import("@/app/api/public/comments/route");
    const { commentService } = await import("@/services/commentService");
    const context = { params: Promise.resolve({}) } as never;
    const send = (extra: Record<string, unknown>) =>
        POST(
            new NextRequest(`http://${HOST}/api/public/comments`, {
                method: "POST",
                headers: { host: HOST, "content-type": "application/json" },
                body: JSON.stringify({ pageId, author: "Ann", email: "ann@example.test", content: "hi", ...extra }),
            }),
            context
        );

    const listed = await GET(
        new NextRequest(`http://${HOST}/api/public/comments?pageId=${pageId}`, { headers: { host: HOST } }),
        context
    );
    const { formToken } = await listed.json();
    assert.ok(formToken && !formToken.includes(SECRET));

    const oldToken = signCommentFormToken(T, SECRET, Date.now() - 3_600_000);
    const person = await send({ formToken: oldToken, [COMMENT_TRAP_FIELD]: "" });
    const bot = await send({ formToken: oldToken, [COMMENT_TRAP_FIELD]: "http://spam.test" });
    const tooFast = await send({ formToken });

    const answers = [];
    for (const res of [person, bot, tooFast]) {
        assert.equal(res.status, 201);
        const { id, date, ...rest } = await res.json();
        assert.ok(id && date);
        answers.push(rest);
    }
    assert.deepEqual(answers[1], answers[0]);
    assert.deepEqual(answers[2], answers[0]);

    const { counts } = await commentService.listComments(T, 1, 20);
    assert.deepEqual([counts.approved, counts.pending, counts.spam], [1, 0, 2]);
    assert.equal((await commentService.listPublicComments(pageId, T)).length, 1);

    // A false positive is recovered from the Spam tab.
    const [caught] = (await commentService.listComments(T, 1, 20, "spam")).comments;
    await commentService.approveComment(caught.id, T);
    assert.equal((await commentService.listPublicComments(pageId, T)).length, 2);

    // The existing rate limit still applies (5 a minute per address).
    await send({});
    await send({});
    assert.equal((await send({})).status, 429);
});
