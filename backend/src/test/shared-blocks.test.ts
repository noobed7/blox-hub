import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { ready, makeTenant, closeDb } from "./setup";

let A: string;
let B: string;

before(async () => {
    await ready;
    A = await makeTenant("sa@example.test");
    B = await makeTenant("sb@example.test");
});
after(closeDb);

const uuid = () => crypto.randomUUID();
const text = (id: string, html: string, sharedId?: string) => ({
    id,
    type: "text-block" as const,
    order: 0,
    props: { content: html },
    ...(sharedId ? { sharedId } : {}),
});

test("page schema keeps sharedId, including inside two-column blocks", async () => {
    const { updatePageSchema } = await import("@/types/page");
    const sid = uuid();
    const parsed = updatePageSchema.parse({
        title: "T",
        status: "draft",
        content: [
            text("a", "x", sid),
            {
                id: "cols",
                type: "two-column-layout",
                order: 1,
                props: {
                    leftWidth: 50, rightWidth: 50, gap: 10, reverseOnMobile: false,
                    leftContent: [text("l", "l", sid)],
                    rightContent: [],
                },
            },
        ],
    });
    assert.equal(parsed.content[0].sharedId, sid);
    const cols = parsed.content[1].props as { leftContent: { sharedId?: string }[] };
    assert.equal(cols.leftContent[0].sharedId, sid);
});

test("a shared edit propagates to every page that uses it", async () => {
    const { sharedBlockService } = await import("@/services/sharedBlockService");
    const { pageService } = await import("@/services/pageService");
    const shared = await sharedBlockService.create({ name: "Footer", type: "text-block", props: { content: "v1" } }, A);

    const p1 = await pageService.createPage(
        { title: "One", status: "published", content: [text("b1", "v1", shared.id)] } as never, A);
    const p2 = await pageService.createPage(
        { title: "Two", status: "draft", content: [text("b2", "v1", shared.id)] } as never, A);

    let list = await sharedBlockService.list(A);
    assert.equal(list.length, 1);
    assert.deepEqual(list[0].pages.map((p) => [p.slug, p.published]).sort(), [["one", true], ["two", false]]);

    // Edit from page one: only the props of the shared block change via sharedUpdates.
    await pageService.updatePage(p1.draft.id, {
        title: "One", status: "published",
        content: [text("b1", "v1", shared.id)],
        sharedUpdates: [{ id: shared.id, props: { content: "v2" }, baseUpdatedAt: shared.updatedAt.toISOString() }],
    } as never, A);

    // Public render of page two (never re-saved) resolves v2 even though its stored snapshot is v1.
    const { pageRepository } = await import("@/repository/pageRepository");
    const stored = (await pageRepository.getById(p2.draft.id, A))!;
    assert.equal((stored.content![0].props as { content: string }).content, "v1");
    // The admin read resolves too and reports the version it read.
    const editorView = await pageService.getPageById(p2.draft.id, A);
    assert.equal((editorView.content![0].props as { content: string }).content, "v2");
    assert.ok(editorView.sharedVersions[shared.id]);
    assert.equal(
        ((await pageService.listPages(A, 1, 50)).pages.find((p) => p.id === p2.draft.id)!.content![0].props as { content: string }).content,
        "v2");
    const resolved = await sharedBlockService.resolveContent(stored.content, A);
    assert.equal((resolved![0].props as { content: string }).content, "v2");
    assert.equal(resolved![0].id, "b2"); // ids (bindings target them) and sharedId survive
    assert.equal(resolved![0].sharedId, shared.id);

    const pub = await pageService.getPublicPage("one", A);
    assert.equal((pub.content![0].props as { content: string }).content, "v2");

    list = await sharedBlockService.list(A);
    assert.equal((list[0].props as { content: string }).content, "v2");
});

test("a stale page copy never overwrites a newer shared version", async () => {
    const { sharedBlockService } = await import("@/services/sharedBlockService");
    const { pageService } = await import("@/services/pageService");
    const shared = await sharedBlockService.create({ name: "Bar", type: "text-block", props: { content: "s1" } }, A);
    const loadedAt = shared.updatedAt.toISOString();
    const page = await pageService.createPage(
        { title: "Stale", status: "published", content: [text("s", "s1", shared.id)] } as never, A);

    // Someone else edits the shared block.
    await sharedBlockService.update(shared.id, { props: { content: "s2" }, baseUpdatedAt: loadedAt }, A);

    // Saving with the stale snapshot and NO shared edit keeps s2 (snapshot is refreshed).
    const saved = await pageService.updatePage(page.draft.id, {
        title: "Stale", status: "published", content: [text("s", "s1", shared.id)],
    } as never, A);
    assert.equal((saved.published!.content![0].props as { content: string }).content, "s2");

    // Saving a real edit based on the old version is rejected, and s2 survives.
    await assert.rejects(
        () => pageService.updatePage(page.draft.id, {
            title: "Stale", status: "published", content: [text("s", "s1", shared.id)],
            sharedUpdates: [{ id: shared.id, props: { content: "mine" }, baseUpdatedAt: loadedAt }],
        } as never, A),
        { name: "ConflictError" }
    );
    const after = (await sharedBlockService.list(A)).find((b) => b.id === shared.id)!;
    assert.equal((after.props as { content: string }).content, "s2");
});

test("shared blocks are tenant scoped", async () => {
    const { sharedBlockService } = await import("@/services/sharedBlockService");
    const { pageService } = await import("@/services/pageService");
    const shared = await sharedBlockService.create({ name: "Mine", type: "text-block", props: { content: "a" } }, A);

    assert.deepEqual((await sharedBlockService.list(B)).map((b) => b.id), []);
    await assert.rejects(() => sharedBlockService.update(shared.id, { props: { content: "evil" } }, B), { name: "NotFoundError" });

    // B cannot reference A's shared block from a page (create or update).
    await assert.rejects(
        () => pageService.createPage({ title: "X", status: "draft", content: [text("x", "a", shared.id)] } as never, B),
        { name: "BadRequestError" });
    const bp = await pageService.createPage({ title: "Y", status: "draft", content: [] } as never, B);
    await assert.rejects(
        () => pageService.updatePage(bp.draft.id, { title: "Y", status: "draft", content: [text("x", "a", shared.id)] } as never, B),
        { name: "BadRequestError" });
    await assert.rejects(
        () => pageService.updatePage(bp.draft.id, {
            title: "Y", status: "draft", content: [],
            sharedUpdates: [{ id: shared.id, props: {}, baseUpdatedAt: new Date().toISOString() }],
        } as never, B),
        { name: "BadRequestError" });

    // Resolution never leaks A's content into B even if B's stored content holds A's id.
    const leaked = await sharedBlockService.resolveContent([text("x", "B-snapshot", shared.id)] as never, B);
    assert.equal((leaked![0].props as { content: string }).content, "B-snapshot");
    assert.equal((await sharedBlockService.list(A)).find((b) => b.id === shared.id)!.props.content, "a");
});

test("unlinking and deleting a block from a page leave the shared block alone", async () => {
    const { sharedBlockService } = await import("@/services/sharedBlockService");
    const { pageService } = await import("@/services/pageService");
    const shared = await sharedBlockService.create({ name: "Keep", type: "text-block", props: { content: "k" } }, A);
    const page = await pageService.createPage(
        { title: "Del", status: "draft", content: [text("d", "k", shared.id)] } as never, A);
    await pageService.updatePage(page.draft.id, { title: "Del", status: "draft", content: [] } as never, A);
    const entry = (await sharedBlockService.list(A)).find((b) => b.id === shared.id)!;
    assert.equal(entry.pages.length, 0);
    assert.equal((entry.props as { content: string }).content, "k");
});

test("layout blocks cannot be shared and nested shared blocks resolve", async () => {
    const { sharedBlockService } = await import("@/services/sharedBlockService");
    await assert.rejects(
        () => sharedBlockService.create({ name: "L", type: "two-column-layout", props: {} }, A),
        { name: "BadRequestError" });
    const shared = await sharedBlockService.create({ name: "N", type: "text-block", props: { content: "n1" } }, A);
    const content = [{
        id: "cols", type: "two-column-layout", order: 0,
        props: { leftWidth: 50, rightWidth: 50, gap: 1, reverseOnMobile: false,
            leftContent: [text("nested", "old", shared.id)], rightContent: [] },
    }];
    const resolved = await sharedBlockService.resolveContent(content as never, A);
    const left = (resolved![0].props as { leftContent: { props: { content: string } }[] }).leftContent;
    assert.equal(left[0].props.content, "n1");
});
