import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { ready, makeTenant, closeDb } from "./setup";
import type { Design } from "@/render/style";

before(() => ready);
after(closeDb);

const block = (content: string, sharedId?: string) =>
    [{ id: "a", type: "text-block" as const, order: 0, props: { content }, ...(sharedId ? { sharedId } : {}) }];
const red: Design = { colors: { primary: "0 90% 40%" } };
const blue: Design = { colors: { primary: "220 90% 40%" } };
const green: Design = { colors: { primary: "120 90% 30%" } };

/** A tenant with two published pages that both use one shared block. */
const setup = async (name: string) => {
    const { sharedBlockService } = await import("@/services/sharedBlockService");
    const { pageService } = await import("@/services/pageService");
    const { settingsService } = await import("@/services/settingsService");
    const T = await makeTenant(`${name}@example.test`);
    const shared = await sharedBlockService.create({ name: "Footer", type: "text-block", props: { content: "v1" } }, T);
    const make = (title: string) =>
        pageService.createPage({ title, status: "published", content: block("v1", shared.id) } as never, T);
    const one = await make("One");
    const two = await make("Two");

    const save = (pageId: string, status: "draft" | "published", extra: Record<string, unknown> = {}) =>
        pageService.updatePage(pageId, { title: "T", status, content: block("v1", shared.id), ...extra } as never, T);
    const version = async () => (await pageService.getPageById(one.draft.id, T)).sharedVersions[shared.id];
    const edit = async (content: string, base?: string) =>
        [{ id: shared.id, props: { content }, baseUpdatedAt: base ?? await version() }];
    /** What a visitor gets: both pages' shared text and the design. */
    const visitor = async () => ({
        one: (await pageService.getPublicPage("one", T)).content![0].props.content,
        two: (await pageService.getPublicPage("two", T)).content![0].props.content,
        settings: await settingsService.getPublicSettings(T),
    });
    const builder = async (pageId: string) => {
        const page = await pageService.getPageById(pageId, T);
        const s = await settingsService.getSettings(T);
        return { text: page.content![0].props.content, design: s.designDraft ?? s.design ?? {} };
    };
    return { T, shared, one, two, save, version, edit, visitor, builder, pageService, sharedBlockService, settingsService };
};

test("a draft save changes nothing visitors see, the builder keeps it, and publish makes it live", async () => {
    const t = await setup("draft-then-publish");
    const before = await t.visitor();

    await t.save(t.one.draft.id, "draft", { sharedUpdates: await t.edit("v2"), designUpdate: { design: red, base: {} } });

    assert.deepEqual(await t.visitor(), before);
    assert.equal("designDraft" in before.settings, false);
    assert.deepEqual(await t.builder(t.one.draft.id), { text: "v2", design: red });
    assert.deepEqual(await t.builder(t.two.draft.id), { text: "v2", design: red });
    const [listed] = await t.sharedBlockService.list(t.T);
    assert.equal(listed.pending, true);
    assert.equal(listed.props.content, "v2");

    // The builder publishes, naming what it was showing; the other page gets it too.
    await t.save(t.one.draft.id, "published", {
        publishPending: { design: red, shared: { [t.shared.id]: await t.version() } },
    });
    const after = await t.visitor();
    assert.equal(after.one, "v2");
    assert.equal(after.two, "v2");
    assert.deepEqual(after.settings.design, red);
    assert.equal((await t.settingsService.getSettings(t.T)).designDraft, null);
    assert.equal((await t.sharedBlockService.list(t.T))[0].pending, false);
});

test("publishing in one step makes the user's own changes live", async () => {
    const t = await setup("one-step");
    const saved = await t.save(t.one.draft.id, "published", {
        sharedUpdates: await t.edit("v2"), designUpdate: { design: red, base: {} },
    });
    assert.equal(saved.published!.content![0].props.content, "v2");
    const live = await t.visitor();
    assert.equal(live.two, "v2");
    assert.deepEqual(live.settings.design, red);
});

test("a publish that does not name the pending changes leaves them private", async () => {
    const t = await setup("unnamed");
    await t.save(t.one.draft.id, "draft", { sharedUpdates: await t.edit("v2"), designUpdate: { design: red, base: {} } });
    const saved = await t.save(t.two.draft.id, "published");
    assert.equal(saved.published!.content![0].props.content, "v1");
    const live = await t.visitor();
    assert.equal(live.two, "v1");
    assert.equal(live.settings.design, null);
    assert.deepEqual(await t.builder(t.two.draft.id), { text: "v2", design: red });
});

test("two editors cannot silently overwrite each other's pending changes", async () => {
    const t = await setup("two-editors");
    const loadedAt = await t.version();
    await t.save(t.one.draft.id, "draft", { sharedUpdates: await t.edit("mine", loadedAt), designUpdate: { design: red, base: {} } });

    for (const extra of [
        { sharedUpdates: await t.edit("theirs", loadedAt) },
        { designUpdate: { design: blue, base: {} } },
        { publishPending: { shared: { [t.shared.id]: loadedAt } } },
        { publishPending: { design: {} } },
    ]) {
        const status = "publishPending" in extra ? "published" : "draft";
        await assert.rejects(() => t.save(t.two.draft.id, status, extra), { name: "ConflictError" });
    }
    assert.deepEqual(await t.builder(t.two.draft.id), { text: "mine", design: red });
    assert.equal((await t.visitor()).two, "v1");

    // A conflict rolls the whole save back, including the part that was not stale.
    const mixed = { designUpdate: { design: blue, base: red }, sharedUpdates: await t.edit("theirs", loadedAt) };
    await assert.rejects(() => t.save(t.two.draft.id, "draft", mixed), { name: "ConflictError" });
    assert.deepEqual((await t.builder(t.two.draft.id)).design, red);

    // Built on what is pending, a second edit is accepted.
    await t.save(t.two.draft.id, "draft", { designUpdate: { design: blue, base: red } });
    assert.deepEqual((await t.builder(t.one.draft.id)).design, blue);
});

test("the Design screen cannot lose pending changes without having seen them", async () => {
    const t = await setup("design-screen");
    await t.save(t.one.draft.id, "draft", { designUpdate: { design: red, base: {} } });

    const put = (input: Record<string, unknown>) => t.settingsService.updateSettings(input as never, t.T);
    await assert.rejects(() => put({ design: green }), { name: "ConflictError" });
    await assert.rejects(() => put({ design: green, designBase: {} }), { name: "ConflictError" });
    // Other settings save without touching either design.
    await put({ siteTitle: "Renamed" });
    assert.deepEqual((await t.builder(t.one.draft.id)).design, red);
    assert.equal((await t.visitor()).settings.design, null);

    // Having seen them, its save goes live and replaces them.
    const saved = await put({ design: green, designBase: red });
    assert.deepEqual(saved.design, green);
    assert.equal(saved.designDraft, null);
    // A builder still showing the old pending design is refused.
    await assert.rejects(
        () => t.save(t.one.draft.id, "draft", { designUpdate: { design: blue, base: red } }),
        { name: "ConflictError" });
});

test("discarding returns the builder to the live values, and reverting an edit clears it", async () => {
    const t = await setup("discard");
    await t.save(t.one.draft.id, "draft", { sharedUpdates: await t.edit("v2"), designUpdate: { design: red, base: {} } });
    // A direct shared block edit would be overwritten on publish, so it is refused.
    await assert.rejects(
        () => t.sharedBlockService.update(t.shared.id, { props: { content: "direct" } }, t.T), { name: "ConflictError" });

    await t.sharedBlockService.discardDraft(t.shared.id, t.T);
    await t.settingsService.discardDesignDraft(t.T);
    assert.deepEqual(await t.builder(t.one.draft.id), { text: "v1", design: {} });

    await t.save(t.one.draft.id, "draft", { sharedUpdates: await t.edit("v2"), designUpdate: { design: red, base: {} } });
    await t.save(t.one.draft.id, "draft", { sharedUpdates: await t.edit("v1"), designUpdate: { design: {}, base: red } });
    assert.equal((await t.sharedBlockService.list(t.T))[0].pending, false);
    assert.equal((await t.settingsService.getSettings(t.T)).designDraft, null);
});

test("previews get the pending shared block, the public render does not", async () => {
    const t = await setup("preview");
    await t.save(t.one.draft.id, "draft", { sharedUpdates: await t.edit("v2") });
    const resolve = async (pending: boolean) =>
        (await t.sharedBlockService.resolveContent(block("old", t.shared.id) as never, t.T, undefined, pending))![0]
            .props as { content: string };
    assert.equal((await resolve(true)).content, "v2");
    assert.equal((await resolve(false)).content, "v1");
});

test("pending changes stay inside their tenant", async () => {
    const a = await setup("tenant-a");
    const b = await setup("tenant-b");
    await a.save(a.one.draft.id, "draft", { sharedUpdates: await a.edit("secret"), designUpdate: { design: red, base: {} } });

    await assert.rejects(() => b.sharedBlockService.discardDraft(a.shared.id, b.T), { name: "NotFoundError" });
    await b.settingsService.discardDesignDraft(b.T);
    await b.save(b.one.draft.id, "published", {
        publishPending: { design: red, shared: { [a.shared.id]: await a.version() } },
    });
    assert.equal((await b.settingsService.getSettings(b.T)).designDraft, null);
    assert.equal((await b.visitor()).settings.design, null);
    assert.equal((await b.sharedBlockService.list(b.T))[0].props.content, "v1");

    assert.deepEqual(await a.builder(a.one.draft.id), { text: "secret", design: red });
    assert.equal((await a.visitor()).one, "v1");
});

test("the page schema accepts the pending fields and rejects unsafe design values", async () => {
    const { updatePageSchema, createPageSchema } = await import("@/types/page");
    const input = { title: "T", status: "draft", content: [] };
    const id = crypto.randomUUID();
    assert.deepEqual(
        createPageSchema.parse({ ...input, sharedUpdates: [{ id, props: {}, baseUpdatedAt: "x" }] }).sharedUpdates?.[0].id, id);
    assert.deepEqual(updatePageSchema.parse({ ...input, designUpdate: { design: red, base: {} } }).designUpdate?.design, red);
    assert.equal(updatePageSchema.safeParse({
        ...input, designUpdate: { design: { colors: { primary: "red;}" } }, base: {} },
    }).success, false);
});
