import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { ready, makeTenant, closeDb } from "./setup";

before(() => ready);
after(closeDb);

type Text = { content: string };
const nested = (content: string, sharedId: string, column: "leftContent" | "rightContent") => [
    {
        id: "cols",
        type: "two-column-layout" as const,
        order: 0,
        props: {
            leftWidth: 70, rightWidth: 30, gap: 40, reverseOnMobile: false,
            leftContent: [] as unknown[], rightContent: [] as unknown[],
            [column]: [{ id: `in-${column}`, type: "text-block", order: 0, props: { content }, sharedId }],
        },
    },
];
const textIn = (content: unknown, column: "leftContent" | "rightContent") =>
    ((content as ReturnType<typeof nested>)[0].props[column] as { props: Text; sharedId?: string }[])[0];

test("a shared block inside a column stays private in a draft and goes live on every page on publish", async () => {
    const { sharedBlockService } = await import("@/services/sharedBlockService");
    const { pageService } = await import("@/services/pageService");
    const { createPageSchema } = await import("@/types/page");
    const T = await makeTenant("nested-shared@example.test");
    const shared = await sharedBlockService.create({ name: "Author", type: "text-block", props: { content: "v1" } }, T);

    const create = (title: string, column: "leftContent" | "rightContent") =>
        pageService.createPage(createPageSchema.parse({ title, status: "published", content: nested("v1", shared.id, column) }), T);
    const home = await create("Home", "leftContent");
    await create("Recipes", "rightContent");
    const [listed] = await sharedBlockService.list(T);
    assert.deepEqual(listed.pages.map((p) => p.slug).sort(), ["home", "recipes"]);

    const visitor = async () => [
        textIn((await pageService.getPublicPage("home", T)).content, "leftContent").props.content,
        textIn((await pageService.getPublicPage("recipes", T)).content, "rightContent").props.content,
    ];
    const version = async () => (await pageService.getPageById(home.draft.id, T)).sharedVersions[shared.id];
    const save = async (status: "draft" | "published", extra: Record<string, unknown>) =>
        pageService.updatePage(home.draft.id, {
            title: "Home", status, content: nested("v1", shared.id, "leftContent"), ...extra,
        } as never, T);

    const draft = await save("draft", {
        sharedUpdates: [{ id: shared.id, props: { content: "v2" }, baseUpdatedAt: await version() }],
    });
    assert.equal(textIn(draft.draft.content, "leftContent").props.content, "v2");
    assert.deepEqual(await visitor(), ["v1", "v1"]);
    assert.equal((await sharedBlockService.list(T))[0].pending, true);

    await save("published", { publishPending: { shared: { [shared.id]: await version() } } });
    assert.deepEqual(await visitor(), ["v2", "v2"]);
    const [after_] = await sharedBlockService.list(T);
    assert.equal(after_.pending, false);
    assert.equal(textIn((await pageService.getPageById(home.draft.id, T)).content, "leftContent").sharedId, shared.id);
});
