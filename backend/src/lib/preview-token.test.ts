import { test } from "node:test";
import assert from "node:assert/strict";
import { signPreviewToken, verifyPreviewToken } from "./preview-token";

const SECRET = "s".repeat(40);
const CLIENT = "11111111-1111-1111-1111-111111111111";
const ENTRY = "22222222-2222-2222-2222-222222222222";
const NOW = 1_700_000_000;

const issue = (over: Partial<Parameters<typeof signPreviewToken>[0]> = {}) =>
    signPreviewToken({ secret: SECRET, clientGuid: CLIENT, entryId: ENTRY, now: NOW, ...over });

test("round-trips tenant, entry and expiry", () => {
    const { token, expiresAt } = issue();
    assert.deepEqual(verifyPreviewToken(token, SECRET, NOW + 1), { c: CLIENT, e: ENTRY, x: expiresAt });
});

test("rejects expired tokens", () => {
    const { token, expiresAt } = issue({ ttlSeconds: 60 });
    assert.ok(verifyPreviewToken(token, SECRET, expiresAt - 1));
    assert.equal(verifyPreviewToken(token, SECRET, expiresAt), null);
    assert.equal(verifyPreviewToken(token, SECRET, expiresAt + 100), null);
});

test("rejects a different secret", () => {
    const { token } = issue();
    assert.equal(verifyPreviewToken(token, "o".repeat(40), NOW + 1), null);
});

test("rejects tampered payload (tenant, entry or expiry swapped)", () => {
    const { token } = issue();
    const [body, mac] = token.split(".");
    const payload = JSON.parse(Buffer.from(body, "base64url").toString());
    for (const patch of [{ c: "other" }, { e: "other" }, { x: payload.x + 99999 }]) {
        const forged = Buffer.from(JSON.stringify({ ...payload, ...patch })).toString("base64url");
        assert.equal(verifyPreviewToken(`${forged}.${mac}`, SECRET, NOW + 1), null);
    }
});

test("rejects tampered or malformed signatures and tokens", () => {
    const { token } = issue();
    const [body, mac] = token.split(".");
    const flipped = (mac[0] === "A" ? "B" : "A") + mac.slice(1);
    for (const bad of [`${body}.${flipped}`, `${body}.`, `${body}`, "", "a.b.c", `${body}.${mac}x`, "x".repeat(5000)]) {
        assert.equal(verifyPreviewToken(bad, SECRET, NOW + 1), null);
    }
    assert.equal(verifyPreviewToken(undefined as unknown as string, SECRET, NOW + 1), null);
});

test("tokens for different entries/tenants differ and are bound", () => {
    const a = issue();
    const b = issue({ entryId: "33333333-3333-3333-3333-333333333333" });
    assert.notEqual(a.token, b.token);
    assert.equal(verifyPreviewToken(b.token, SECRET, NOW + 1)?.e, "33333333-3333-3333-3333-333333333333");
});

test("a bare HMAC of the raw secret (no derivation) is not accepted", async () => {
    const { createHmac } = await import("node:crypto");
    const body = Buffer.from(JSON.stringify({ c: CLIENT, e: ENTRY, x: NOW + 600 })).toString("base64url");
    const mac = createHmac("sha256", SECRET).update(body).digest("base64url");
    assert.equal(verifyPreviewToken(`${body}.${mac}`, SECRET, NOW + 1), null);
});
