import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { ready, makeTenant, closeDb, testDb, client } from "./setup";
import * as schema from "@/db/index";
import type { Component } from "@/types/page";

before(() => ready);
after(closeDb);

const content = (text: string) => [{ id: "a", type: "text-block", order: 0, props: { content: text } }] as unknown as Component[];

const setup = async (email: string) => {
    const T = await makeTenant(email);
    const [draft] = await testDb.insert(schema.pagesTable)
        .values({ clientGuid: T, slug: "tpl", title: "Tpl", status: "draft", content: content("draft") }).returning();
    await testDb.insert(schema.collectionsTable).values({
        clientGuid: T, name: "N", namePlural: "Ns", slug: "n", basePath: "n", fields: [], singleTemplatePageId: draft.id,
    });
    return { T, draft };
};
const text = (page: { content: unknown } | null) => (page?.content as { props: { content: string } }[] | undefined)?.[0].props.content;

test("visitors see only the published template; previews see the draft; the assigned id is kept", async () => {
    const { findTemplateVersion } = await import("@/lib/template-pages");
    const { pageRepository } = await import("@/repository/pageRepository");
    const { T, draft } = await setup("versions@example.test");

    assert.equal(await findTemplateVersion(draft.id, T), null);
    assert.equal(text(await findTemplateVersion(draft.id, T, true)), "draft");

    await testDb.insert(schema.pagesTable)
        .values({ clientGuid: T, slug: "tpl", title: "Tpl", status: "published", content: content("live") });
    const live = await findTemplateVersion(draft.id, T);
    assert.equal(text(live), "live");
    assert.equal(live!.id, draft.id);
    assert.equal(text(await findTemplateVersion(draft.id, T, true)), "draft");

    // A published template is not listed as a page of its own.
    assert.deepEqual(await pageRepository.listPublic(T), []);
    assert.ok((await pageRepository.templateSlugs(T)).has("tpl"));
});

test("the SQL migration publishes assigned templates that were never published", async () => {
    const { T } = await setup("unpublished@example.test");
    await testDb.insert(schema.pagesTable)
        .values({ clientGuid: T, slug: "other", title: "Other", status: "draft", content: content("x") });
    const sql = readFileSync(path.join(process.cwd(), "src/drizzle/0017_publish_assigned_templates.sql"), "utf8");
    await client.exec(sql);
    await client.exec(sql);
    const rows = await testDb.select().from(schema.pagesTable).where(eq(schema.pagesTable.clientGuid, T));
    assert.deepEqual(rows.map((r) => `${r.slug}:${r.status}`).sort(), ["other:draft", "tpl:draft", "tpl:published"]);
});
