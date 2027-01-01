import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { ready, makeTenant, closeDb } from "./setup";

let A: string;
let B: string;

before(async () => {
    await ready;
    A = await makeTenant("a@example.test");
    B = await makeTenant("b@example.test");
});
after(closeDb);

const notFound = (fn: () => Promise<unknown>) =>
    assert.rejects(fn, (e: Error) => e.name === "NotFoundError" || e.name === "BadRequestError");

test("pages are tenant scoped", async () => {
    const { pageService } = await import("@/services/pageService");
    const created = await pageService.createPage(
        { title: "About", content: [], status: "published" } as never,
        A
    );
    const id = created.draft.id;
    await notFound(() => pageService.getPageById(id, B));
    await notFound(() => pageService.updatePage(id, { title: "Hacked" } as never, B));
    await assert.rejects(() => pageService.deletePage(id, B), { name: "NotFoundError" });
    await assert.rejects(() => pageService.deletePage("about", B), { name: "NotFoundError" });
    await assert.rejects(() => pageService.getPublicPage("about", B), { name: "NotFoundError" });
    assert.equal((await pageService.listPages(B, 1, 50)).total, 0);
    assert.equal((await pageService.listPublicPages(B)).length, 0);
    assert.ok(await pageService.getPageById(id, A));
    assert.ok(await pageService.getPublicPage("about", A));
});

test("collections, categories and entries are tenant scoped", async () => {
    const { collectionService } = await import("@/services/collectionService");
    const { categoryService } = await import("@/services/categoryService");
    const { entryService } = await import("@/services/entryService");

    const col = await collectionService.createCollection(
        { name: "Post", namePlural: "Posts", fields: [] } as never,
        A
    );
    const cat = await categoryService.createCategory({ name: "Soups", collectionId: col.id } as never, A);
    const entry = await entryService.createEntry(col.id, { title: "Hello", status: "draft" } as never, A);

    // B cannot read/modify/delete A's rows
    await notFound(() => collectionService.getCollection(col.id, B));
    await notFound(() => collectionService.updateCollection(col.id, { name: "x" } as never, B));
    await notFound(() => collectionService.deleteCollection(col.id, B));
    await notFound(() => categoryService.getCategory(cat.id, B));
    await notFound(() => categoryService.updateCategory(cat.id, { name: "x" } as never, B));
    await notFound(() => categoryService.deleteCategory(cat.id, B));
    await notFound(() => entryService.getEntry(entry.id, B));
    await notFound(() => entryService.updateEntry(entry.id, { title: "x" } as never, B));
    await notFound(() => entryService.deleteEntry(entry.id, B));
    await notFound(() =>
        entryService.listEntries(col.id, B, { page: 1, limit: 10 })
    );
    await notFound(() => entryService.createEntry(col.id, { title: "Evil" } as never, B));
    assert.deepEqual(await collectionService.listCollections(B), []);
    assert.deepEqual(await categoryService.listCategories(B), []);

    // B cannot attach A's category to B's own entry
    const colB = await collectionService.createCollection(
        { name: "Post", namePlural: "Posts", fields: [] } as never,
        B
    );
    await assert.rejects(
        () => entryService.createEntry(colB.id, { title: "t", categoryIds: [cat.id] } as never, B),
        { name: "BadRequestError" }
    );
    // Same slug allowed in different tenants
    assert.equal(colB.slug, col.slug);

    // A's data is intact
    assert.equal((await entryService.getEntry(entry.id, A)).title, "Hello");
});

test("comments are tenant scoped", async () => {
    const { pageService } = await import("@/services/pageService");
    const { commentService } = await import("@/services/commentService");
    const page = await pageService.createPage({ title: "C page", content: [], status: "published" } as never, A);
    const pageId = page.published!.id;

    const c = await commentService.submitPublicComment(
        { pageId, author: "Ann", email: "ann@example.test", content: "hi" },
        A
    );
    await notFound(() => commentService.approveComment(c.id, B));
    await notFound(() => commentService.markAsSpam(c.id, B));
    await notFound(() => commentService.deleteComment(c.id, B));
    await notFound(() => commentService.createAdminReply(c.id, { content: "x" }, B));
    await notFound(() =>
        commentService.submitPublicComment(
            { pageId, author: "Eve", email: "e@example.test", content: "hi" },
            B
        )
    );
    assert.equal((await commentService.listComments(B, 1, 20)).total, 0);
    assert.equal((await commentService.listComments(A, 1, 20)).total, 1);
});

test("subscribers are tenant scoped", async () => {
    const { subscriberService } = await import("@/services/subscriberService");
    await subscriberService.subscribe("reader@example.test", "footer", A);
    await subscriberService.subscribe("reader@example.test", "footer", A); // duplicate ignored
    await subscriberService.subscribe("reader@example.test", undefined, B); // same email, other tenant
    const listA = await subscriberService.list(A, 1, 20);
    assert.equal(listA.total, 1);
    const listB = await subscriberService.list(B, 1, 20);
    assert.equal(listB.total, 1);
    await assert.rejects(() => subscriberService.delete(listA.subscribers[0].id, B), {
        name: "NotFoundError",
    });
    const csvB = await subscriberService.exportCsv(B);
    assert.equal(csvB.trim().split("\r\n").length, 2);
    assert.ok(!csvB.includes("footer"));
});

test("csv export neutralises formula injection", async () => {
    const { subscriberService } = await import("@/services/subscriberService");
    const C = await makeTenant("csv@example.test");
    await subscriberService.subscribe("x@example.test", "=HYPERLINK(1)", C);
    assert.match(await subscriberService.exportCsv(C), /"'=HYPERLINK\(1\)"/);
});

test("contact messages are tenant scoped", async () => {
    const { contactMessageService } = await import("@/services/contactMessageService");
    await contactMessageService.submit(
        { name: "N", email: "n@example.test", subject: "s", message: "m" },
        A
    );
    const list = await contactMessageService.list(A, 1, 20, false);
    assert.equal(list.total, 1);
    const id = list.messages[0].id;
    assert.equal((await contactMessageService.list(B, 1, 20, false)).total, 0);
    await assert.rejects(() => contactMessageService.setRead(id, B, true), { name: "NotFoundError" });
    await assert.rejects(() => contactMessageService.delete(id, B), { name: "NotFoundError" });
    assert.equal((await contactMessageService.setRead(id, A, true)).isRead, true);
    assert.equal((await contactMessageService.list(A, 1, 20, true)).total, 0);
});

test("media is tenant scoped", async () => {
    const { mediaRepository } = await import("@/repository/mediaRepository");
    const { mediaService } = await import("@/services/mediaService");
    const key = `uploads/${A}/pic.png`;
    const row = await mediaRepository.create({
        clientGuid: A, objectKey: key, url: "https://cdn.example.test/" + key,
        filename: "pic.png", mimeType: "image/png", size: 10,
    });
    assert.ok(row);
    assert.equal(mediaService.verifyMediaOwnership(key, A), true);
    assert.equal(mediaService.verifyMediaOwnership(key, B), false);
    await assert.rejects(
        () => mediaService.saveMedia({ objectKey: key, clientGuid: B, filename: "x" }),
        { name: "UnauthorizedError" }
    );
    assert.equal((await mediaService.listMedia(B)).length, 0);
    await assert.rejects(() => mediaService.deleteMedia(row!.id, B), { name: "NotFoundError" });
    await assert.rejects(
        () => mediaService.updateMediaMetadata({ id: row!.id, clientGuid: B, alt: "x" }),
        { name: "NotFoundError" }
    );
    // A can update its own metadata
    const upd = await mediaService.updateMediaMetadata({ id: row!.id, clientGuid: A, alt: "cat" });
    assert.equal(upd!.metadata.alt, "cat");
    assert.equal((await mediaService.listMedia(A)).length, 1);
});

test("domains are tenant scoped and globally unique", async () => {
    const { domainService } = await import("@/services/domainService");
    const d = await domainService.createDomain({ domain: "blog-a.example.test", isPrimary: true } as never, A);
    await assert.rejects(
        () => domainService.createDomain({ domain: "blog-a.example.test" } as never, B),
        { name: "ConflictError" }
    );
    // same tenant re-adding returns the existing record
    const again = await domainService.createDomain({ domain: "blog-a.example.test" } as never, A);
    assert.equal(again.id, d.id);
    await assert.rejects(() => domainService.deleteDomain(d.id, B), { name: "NotFoundError" });
    await assert.rejects(() => domainService.verifyDomain(d.id, B), { name: "NotFoundError" });
    assert.deepEqual(await domainService.listDomains(B), []);
    const { domainRepository } = await import("@/repository/domainRepository");
    assert.equal(await domainRepository.getClientGuidByDomain("blog-a.example.test"), A);
    await domainService.deleteDomain(d.id, A);
    assert.equal(await domainRepository.getClientGuidByDomain("blog-a.example.test"), null);
});
