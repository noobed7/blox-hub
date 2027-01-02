import { test, after } from "node:test";
import assert from "node:assert/strict";
import { client, ready, makeTenant, closeDb } from "./setup";
import { pageService } from "../services/pageService";
import { ConflictError } from "../lib/errors";

after(closeDb);

const input = (title: string, status: "draft" | "published", description: string) =>
    ({ title, status, description, content: [] });

test("a second page with the same title does not overwrite the first", async () => {
    await ready;
    const a = await makeTenant("a@example.com");
    await pageService.createPage(input("About", "published", "original"), a);

    await assert.rejects(pageService.createPage(input("About", "published", "replacement"), a), ConflictError);
    await assert.rejects(pageService.createPage(input("about", "draft", "replacement"), a), ConflictError);

    const rows = (await client.query("select description from pages where client_guid = $1", [a])).rows as { description: string }[];
    assert.deepEqual(rows.map((r) => r.description), ["original", "original"]);

    // Addresses are per blog: another tenant can use the same title.
    const b = await makeTenant("b@example.com");
    await pageService.createPage(input("About", "published", "theirs"), b);
});
