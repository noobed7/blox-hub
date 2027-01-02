import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { ready, makeTenant, closeDb } from "./setup";
import type { BlogComponent } from "@/render/types";

let T: string;
let OTHER: string;
let pageId: string;
let otherPageId: string;
let entryId: string;
let draftId: string;

before(async () => {
    await ready;
    T = await makeTenant("a@example.test");
    OTHER = await makeTenant("b@example.test");
    const { pageService } = await import("@/services/pageService");
    const { collectionService } = await import("@/services/collectionService");
    const { entryService } = await import("@/services/entryService");
    const mkPage = async (tenant: string) =>
        (await pageService.createPage({ title: "Tpl", content: [], status: "published" } as never, tenant)).published!.id;
    pageId = await mkPage(T);
    otherPageId = await mkPage(OTHER);
    const col = await collectionService.createCollection(
        { name: "Рецепта", namePlural: "Рецепти", fields: [{ key: "recipe", label: "R", type: "recipe" }] } as never,
        T
    );
    const mk = async (title: string, status: string, tags: string[]) =>
        (await entryService.createEntry(col.id, { title, status, data: { recipe: { tags } } } as never, T)).id;
    entryId = await mk("Кекс", "published", ["lowcarb", "Десерт"]);
    await mk("Супа", "published", ["soup"]);
    draftId = await mk("Чернова", "draft", ["lowcarb"]);
    const { settingsRepository } = await import("@/repository/settingsRepository");
    await settingsRepository.upsert(T, { requireApproval: false, requirePreviousApproval: false });
});
after(closeDb);

test("search finds recipes by tag (any case, Cyrillic), not drafts or other tenants", async () => {
    const { searchSite } = await import("@/lib/site-search");
    const byTag = await searchSite(T, "LOWCARB", 1);
    assert.deepEqual(byTag.hits.map((h) => h.title), ["Кекс"]);
    assert.equal((await searchSite(T, "десерт", 1)).total, 1);
    assert.equal((await searchSite(OTHER, "lowcarb", 1)).total, 0);
});

test("likes: one per browser, idempotent, removable, counted per target, tenant isolated", async () => {
    const { likeService } = await import("@/services/likeService");
    const a = "11111111-1111-4111-8111-111111111111";
    const b = "22222222-2222-4222-8222-222222222222";
    assert.deepEqual(await likeService.get(T, { entryId }), { count: 0, liked: false });
    assert.deepEqual(await likeService.set(T, { entryId }, a, true), { count: 1, liked: true });
    assert.equal((await likeService.set(T, { entryId }, a, true)).count, 1, "same browser twice counts once");
    assert.equal((await likeService.set(T, { entryId }, b, true)).count, 2);
    assert.deepEqual(await likeService.get(T, { entryId }, a), { count: 2, liked: true });
    assert.deepEqual(await likeService.get(T, { entryId }), { count: 2, liked: false });
    assert.deepEqual(await likeService.set(T, { entryId }, a, false), { count: 1, liked: false });

    assert.deepEqual(await likeService.set(T, { pageId }, a, true), { count: 1, liked: true }, "page likes are separate");
    assert.equal((await likeService.get(T, { entryId })).count, 1);

    const { NotFoundError } = await import("@/lib/errors");
    await assert.rejects(likeService.get(OTHER, { entryId }), NotFoundError);
    await assert.rejects(likeService.set(OTHER, { pageId }, a, true), NotFoundError);
    await assert.rejects(likeService.set(T, { pageId: otherPageId }, a, true), NotFoundError);
    await assert.rejects(likeService.set(T, { entryId: draftId }, a, true), NotFoundError);
});

test("comments keep an optional website; public output only exposes http(s); replies nest", async () => {
    const { commentService } = await import("@/services/commentService");
    const { createCommentSchema } = await import("@/types/comment");
    const base = { pageId, entryId, author: "Ann", email: "ann@example.test", content: "hi" };
    assert.equal(createCommentSchema.parse({ ...base, website: "example.com/x" }).website, "https://example.com/x");
    assert.equal(createCommentSchema.parse({ ...base, website: "" }).website, "");
    assert.equal(createCommentSchema.safeParse({ ...base, website: "javascript:alert(1)" }).success, false);

    const top = await commentService.submitPublicComment(createCommentSchema.parse({ ...base, website: "example.com" }), T);
    await commentService.submitPublicComment(
        createCommentSchema.parse({ ...base, author: "Bo", content: "re", parentId: top.id }), T
    );
    const tree = await commentService.listPublicComments(pageId, T, entryId);
    assert.equal(tree[0].website, "https://example.com");
    assert.equal(tree[0].replies.length, 1);
    assert.equal(tree[0].replies[0].website, null);
});

test("like button is added once after the share buttons of recipe templates", async () => {
    const { upgradeRecipeLikeButton } = await import("@/data-migrations/recipe-standard-pages");
    const c = (id: string, type: string, props: Record<string, unknown> = {}) => ({ id, type, props, order: 0 }) as BlogComponent;
    const page = [
        c("columns", "two-column-layout", {
            leftContent: [c("r", "recipe-details"), c("s", "share-buttons"), c("cm", "comments-section")],
            rightContent: [],
        }),
    ];
    const next = upgradeRecipeLikeButton(page)!;
    const left = (next[0].props as { leftContent: BlogComponent[] }).leftContent;
    assert.deepEqual(left.map((x) => x.type), ["recipe-details", "share-buttons", "like-button", "comments-section"]);
    assert.deepEqual(left.map((x) => x.order), [0, 1, 2, 3]);
    assert.equal(upgradeRecipeLikeButton(next), null, "second run changes nothing");
    assert.equal(upgradeRecipeLikeButton([c("t", "text-block")]), null);
});
