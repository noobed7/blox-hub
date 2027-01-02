import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { ready, makeTenant, closeDb } from "./setup";

let A: string;
let B: string;

before(async () => {
    await ready;
    A = await makeTenant("da@example.test");
    B = await makeTenant("db@example.test");
});
after(closeDb);

const text = (id: string, content: string, sharedId?: string) => ({
    id, type: "text-block" as const, order: 0, props: { content }, ...(sharedId ? { sharedId } : {}),
});
const columns = (left: object[]) => ({
    id: "cols", type: "two-column-layout" as const, order: 1,
    props: { leftWidth: 50, rightWidth: 50, gap: 10, reverseOnMobile: false, leftContent: left, rightContent: [] },
});

test("renaming keeps the content version, so open editors can still save", async () => {
    const { sharedBlockService } = await import("@/services/sharedBlockService");
    const block = await sharedBlockService.create({ name: "Old", type: "text-block", props: { content: "v1" } }, A);
    await sharedBlockService.update(block.id, { name: "New" }, A);
    const [row] = (await sharedBlockService.list(A)).filter((b) => b.id === block.id);
    assert.equal(row.name, "New");
    assert.equal(row.updatedAt.getTime(), block.updatedAt.getTime());
    await assert.rejects(sharedBlockService.update(block.id, { name: "Mine" }, B), /not found/);
});

test("deleting leaves each page its own copy: live unchanged, drafts keep pending changes", async () => {
    const { sharedBlockService } = await import("@/services/sharedBlockService");
    const { savedTemplateService } = await import("@/services/savedTemplateService");
    const { pageService } = await import("@/services/pageService");
    const { pageRepository } = await import("@/repository/pageRepository");

    const shared = await sharedBlockService.create({ name: "Note", type: "text-block", props: { content: "live" } }, A);
    await pageService.createPage(
        { title: "Published", status: "published", content: [columns([text("n", "live", shared.id)])] } as never, A);
    await pageService.createPage({ title: "Draft only", status: "draft", content: [text("d", "live", shared.id)] } as never, A);
    await savedTemplateService.create({ name: "T", components: [text("t", "live", shared.id)] }, A);
    const draft = (await pageRepository.getBySlugAll("published", A)).draft!;
    const [current] = (await sharedBlockService.list(A)).filter((b) => b.id === shared.id);
    await pageService.updatePage(draft.id, {
        title: "Published", status: "draft", content: [columns([text("n", "pending", shared.id)])],
        sharedUpdates: [{ id: shared.id, props: { content: "pending" }, baseUpdatedAt: current.updatedAt.toISOString() }],
    } as never, A);

    await assert.rejects(sharedBlockService.delete(shared.id, B), /not found/);
    assert.deepEqual(await sharedBlockService.delete(shared.id, A), { pages: 2 });
    assert.equal((await sharedBlockService.list(A)).some((b) => b.id === shared.id), false);

    const nested = (page: { content: unknown } | null) =>
        (page!.content as { props: { leftContent: { sharedId?: string; props: { content: string } }[] } }[])[0].props.leftContent[0];
    const pair = await pageRepository.getBySlugAll("published", A);
    for (const [page, content] of [[pair.published, "live"], [pair.draft, "pending"]] as const) {
        assert.equal(nested(page).props.content, content);
        assert.equal(nested(page).sharedId, undefined);
    }
    const [other] = (await pageRepository.getBySlugAll("draft-only", A)).draft!.content!;
    assert.deepEqual([other.sharedId, other.props.content], [undefined, "pending"]);
    const [template] = await savedTemplateService.list(A);
    assert.equal(template.components[0].sharedId, undefined);
});
