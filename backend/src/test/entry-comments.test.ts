import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { ready, makeTenant, closeDb } from "./setup";

let T: string;
let pageId: string;
let colId: string;
let colSlug: string;
let entryA: string;
let entryB: string;
let draftEntry: string;

before(async () => {
    await ready;
    T = await makeTenant("owner@example.test");
    const { pageService } = await import("@/services/pageService");
    const { collectionService } = await import("@/services/collectionService");
    const { entryService } = await import("@/services/entryService");
    pageId = (await pageService.createPage(
        { title: "Recipe template", content: [], status: "published" } as never, T
    )).published!.id;
    const col = await collectionService.createCollection(
        {
            name: "Рецепта", namePlural: "Рецепти",
            fields: [{ key: "time", label: "Време", type: "text", required: true }],
        } as never,
        T
    );
    colId = col.id;
    colSlug = col.slug;
    const { settingsRepository } = await import("@/repository/settingsRepository");
    await settingsRepository.upsert(T, { requireApproval: false, requirePreviousApproval: false });
    const mk = async (title: string, status: string) =>
        (await entryService.createEntry(colId, { title, status, data: { time: "10м" } } as never, T)).id;
    entryA = await mk("Първа рецепта", "published");
    entryB = await mk("Втора рецепта", "published");
    draftEntry = (await entryService.createEntry(colId, { title: "Чернова" } as never, T)).id;
});
after(closeDb);

const submit = async (over: Record<string, unknown>) => {
    const { commentService } = await import("@/services/commentService");
    return commentService.submitPublicComment(
        { pageId, author: "Ann", email: `a${Math.random()}@example.test`, content: "hello", ...over } as never,
        T
    );
};

test("comments are scoped to their entry", async () => {
    const { commentService } = await import("@/services/commentService");
    const onA = await submit({ entryId: entryA, content: "on A" });
    await submit({ entryId: entryB, content: "on B" });
    const onPage = await submit({ content: "on page" });

    assert.equal(onA.entryId, entryA);
    assert.equal(onA.postTitle, "Първа рецепта");
    assert.equal(onPage.entryId, null);
    assert.equal(onPage.postTitle, "Recipe template");

    const forA = await commentService.listPublicComments(pageId, T, entryA);
    assert.deepEqual(forA.map((c) => c.content), ["on A"]);
    const forB = await commentService.listPublicComments(pageId, T, entryB);
    assert.deepEqual(forB.map((c) => c.content), ["on B"]);
    const forPage = await commentService.listPublicComments(pageId, T);
    assert.deepEqual(forPage.map((c) => c.content), ["on page"]);
});

test("comments on draft or unknown entries are rejected", async () => {
    const { commentService } = await import("@/services/commentService");
    await assert.rejects(() => submit({ entryId: draftEntry }), { name: "NotFoundError" });
    await assert.rejects(
        () => submit({ entryId: "00000000-0000-4000-8000-000000000000" }),
        { name: "NotFoundError" }
    );
    await assert.rejects(() => commentService.listPublicComments(pageId, T, draftEntry), {
        name: "NotFoundError",
    });
});

test("replies stay in the same thread and one level deep", async () => {
    const { commentService } = await import("@/services/commentService");
    const parent = await submit({ entryId: entryA, content: "parent" });
    const reply = await submit({ entryId: entryA, parentId: parent.id, content: "reply" });
    assert.equal(reply.parentId, parent.id);
    await assert.rejects(() => submit({ entryId: entryA, parentId: reply.id }), { name: "BadRequestError" });
    await assert.rejects(() => submit({ entryId: entryB, parentId: parent.id }), { name: "BadRequestError" });
    await assert.rejects(() => submit({ parentId: parent.id }), { name: "BadRequestError" });

    // Admin reply inherits the parent's entry
    const admin = await commentService.createAdminReply(parent.id, { content: "thanks" }, T);
    assert.equal(admin.entryId, entryA);
    assert.equal(admin.status, "approved");

    const tree = await commentService.listPublicComments(pageId, T, entryA);
    const node = tree.find((c) => c.id === parent.id)!;
    assert.deepEqual(node.replies.map((r) => r.content).sort(), ["reply", "thanks"]);
});

test("moderation: previous-approval setting gates new commenters", async () => {
    const { commentService } = await import("@/services/commentService");
    const { settingsRepository: settings } = await import("@/repository/settingsRepository");
    await settings.upsert(T, { requireApproval: false, requirePreviousApproval: true });
    const first = await submit({ entryId: entryB, email: "new@example.test", content: "first" });
    assert.equal(first.status, "pending");
    assert.ok(!(await commentService.listPublicComments(pageId, T, entryB)).some((c) => c.id === first.id));

    await commentService.approveComment(first.id, T);
    const second = await submit({ entryId: entryB, email: "new@example.test", content: "second" });
    assert.equal(second.status, "approved");

    const { settingsRepository } = await import("@/repository/settingsRepository");
    await settingsRepository.upsert(T, { requireApproval: true });
    const third = await submit({ entryId: entryB, email: "new@example.test", content: "third" });
    assert.equal(third.status, "pending");
    await settingsRepository.upsert(T, { requireApproval: false, requirePreviousApproval: false });
    const fourth = await submit({ entryId: entryB, email: "other@example.test", content: "fourth" });
    assert.equal(fourth.status, "approved");

    const spam = await commentService.markAsSpam(fourth.id, T);
    assert.equal(spam.status, "spam");
    const list = await commentService.listComments(T, 1, 100, "spam");
    assert.ok(list.comments.every((c) => c.status === "spam"));
    assert.ok(list.counts.spam >= 1);
});

test("admin list titles entry comments by entry title", async () => {
    const { commentService } = await import("@/services/commentService");
    const all = await commentService.listComments(T, 1, 100);
    const onEntry = all.comments.find((c) => c.entryId === entryA)!;
    assert.equal(onEntry.postTitle, "Първа рецепта");
    const onPage = all.comments.find((c) => c.entryId === null)!;
    assert.equal(onPage.postTitle, "Recipe template");
});

test("deleting an entry deletes its comments, and a comment's replies", async () => {
    const { commentService } = await import("@/services/commentService");
    const { entryService } = await import("@/services/entryService");
    const e = await entryService.createEntry(
        colId, { title: "Temp", status: "published", data: { time: "1" } } as never, T
    );
    const parent = await submit({ entryId: e.id, content: "p" });
    await submit({ entryId: e.id, parentId: parent.id, content: "r" });
    await commentService.deleteComment(parent.id, T);
    const remaining = await commentService.listComments(T, 1, 200);
    assert.ok(!remaining.comments.some((c) => c.id === parent.id));

    await submit({ entryId: e.id, content: "q" });
    await entryService.deleteEntry(e.id, T);
    const { commentRepository } = await import("@/repository/commentRepository");
    const rows = await commentRepository.listApprovedByPage(pageId, T, e.id);
    assert.equal(rows.length, 0);
    await assert.rejects(() => entryService.getEntry(e.id, T), { name: "NotFoundError" });
});

test("entry lifecycle: validation, unique slugs, stable URL once published", async () => {
    const { entryService } = await import("@/services/entryService");
    await assert.rejects(
        () => entryService.createEntry(colId, { title: "X", status: "published", data: {} } as never, T),
        { name: "BadRequestError" }
    );
    const d1 = await entryService.createEntry(colId, { title: "Салата" } as never, T);
    const d2 = await entryService.createEntry(colId, { title: "Салата" } as never, T);
    assert.equal(d1.slug, "salata");
    assert.equal(d2.slug, "salata-2");
    assert.equal(d1.publishedOn, null);

    // draft: slug follows title
    const renamed = await entryService.updateEntry(d1.id, { title: "Супа" } as never, T);
    assert.equal(renamed.slug, "supa");

    // publishing requires required fields
    await assert.rejects(
        () => entryService.updateEntry(d1.id, { status: "published" } as never, T),
        { name: "BadRequestError" }
    );
    const pub = await entryService.updateEntry(
        d1.id, { status: "published", data: { time: "5" } } as never, T
    );
    assert.ok(pub.publishedOn);

    // once published the slug is frozen
    const again = await entryService.updateEntry(d1.id, { title: "Нещо друго" } as never, T);
    assert.equal(again.slug, "supa");
    assert.equal(again.title, "Нещо друго");

    // public API only exposes published entries
    const { entries } = await entryService.listPublicEntries(colSlug, T, { page: 1, limit: 50 });
    assert.ok(entries.some((e) => e.id === d1.id));
    assert.ok(!entries.some((e) => e.id === d2.id));
    await assert.rejects(() => entryService.getPublicEntry(colSlug, "salata-2", T), { name: "NotFoundError" });
    assert.equal((await entryService.getPublicEntry(colSlug, "supa", T)).id, d1.id);
});

test("entry list: search is case-insensitive for Cyrillic; category filter", async () => {
    const { entryService } = await import("@/services/entryService");
    const { categoryService } = await import("@/services/categoryService");
    const cat = await categoryService.createCategory({ name: "Десерти", collectionId: colId } as never, T);
    const e = await entryService.createEntry(
        colId,
        { title: "Шоколадова торта", status: "published", data: { time: "1" }, categoryIds: [cat.id] } as never,
        T
    );
    const byCase = await entryService.listEntries(colId, T, { page: 1, limit: 10, search: "ШОКОЛАД" });
    assert.ok(byCase.entries.some((x) => x.id === e.id));
    const byCat = await entryService.listEntries(colId, T, { page: 1, limit: 10, categoryId: cat.id });
    assert.deepEqual(byCat.entries.map((x) => x.id), [e.id]);
    assert.deepEqual(byCat.entries[0].categoryIds, [cat.id]);
    const pub = await entryService.listPublicEntries(colSlug, T, { page: 1, limit: 10, categorySlug: "deserti" });
    assert.equal(pub.total, 1);

    // collection with entries/categories cannot be deleted
    const { collectionService } = await import("@/services/collectionService");
    await assert.rejects(() => collectionService.deleteCollection(colId, T), { name: "ConflictError" });
    // reserved / colliding base paths
    await assert.rejects(
        () => collectionService.createCollection({ name: "Api", namePlural: "Apis", basePath: "api" } as never, T),
        { name: "BadRequestError" }
    );
    await assert.rejects(
        () => collectionService.createCollection({ name: "Other", namePlural: "O", basePath: "retsepta" } as never, T),
        { name: "ConflictError" }
    );
});

test("entry comments survive switching and deleting the template page", async () => {
    const { commentService } = await import("@/services/commentService");
    const { pageService } = await import("@/services/pageService");
    const { collectionsTable } = await import("@/db/index");
    const { testDb } = await import("./setup");
    const { eq } = await import("drizzle-orm");
    const mkPage = async (title: string) =>
        (await pageService.createPage({ title, content: [], status: "published" } as never, T)).published!.id;

    const oldPage = await mkPage("Old template");
    const newPage = await mkPage("New template");
    const entry = (await entryService_create("Трета рецепта"));
    const first = await submit({ pageId: oldPage, entryId: entry, content: "kept" });
    await testDb.update(collectionsTable).set({ singleTemplatePageId: newPage }).where(eq(collectionsTable.id, colId));

    const listed = await commentService.listPublicComments(newPage, T, entry);
    assert.deepEqual(listed.map((c) => c.content), ["kept"]);
    await submit({ pageId: newPage, entryId: entry, parentId: first.id, content: "later reply" });

    await pageService.deletePage(oldPage, T);
    const after = await commentService.listPublicComments(newPage, T, entry);
    assert.deepEqual(after.map((c) => [c.content, c.replies.length]), [["kept", 1]]);
});

const entryService_create = async (title: string): Promise<string> => {
    const { entryService } = await import("@/services/entryService");
    return (await entryService.createEntry(colId, { title, status: "published", data: { time: "10м" } } as never, T)).id;
};
