import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { ready, makeTenant, closeDb } from "./setup";

before(() => ready);
after(closeDb);

test("the media library lists the newest upload first", async () => {
    const T = await makeTenant("media@example.test");
    const { mediaRepository } = await import("@/repository/mediaRepository");
    for (const name of ["first", "second", "third"]) {
        await mediaRepository.create({
            clientGuid: T, objectKey: `uploads/${T}/${name}`, url: `/${name}`,
            filename: name, mimeType: "image/png", size: 1,
        });
    }
    const listed = await mediaRepository.list({ clientGuid: T });
    assert.deepEqual(listed.map((m) => m.metadata.filename), ["third", "second", "first"]);
});
