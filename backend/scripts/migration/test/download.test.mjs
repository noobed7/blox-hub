import test from "node:test";
import assert from "node:assert/strict";
import { downloadImage, fetchJson, sniffImageType } from "../lib/download.mjs";
import { HOSTS, JPEG, PNG, makeFetch } from "./helpers.mjs";

const U = "https://healthywithdeni.com/wp-content/uploads/a.jpg";
const run = (routes, extra = {}) =>
  downloadImage(U, { fetchImpl: makeFetch(routes), allowedHosts: HOSTS, ...extra });
const code = (p) => p.then(() => null, (e) => e.code);

test("downloads a valid image and reports the sniffed type", async () => {
  const r = await run({ [U]: { body: JPEG, headers: { "content-type": "image/jpeg" } } });
  assert.equal(r.contentType, "image/jpeg");
  assert.equal(r.body.length, JPEG.length);
});

test("follows redirects within the allowlist only", async () => {
  const ok = await run({
    [U]: { status: 301, headers: { location: "https://www.healthywithdeni.com/b.png" } },
    "https://www.healthywithdeni.com/b.png": { body: PNG, headers: { "content-type": "image/png" } },
  });
  assert.equal(ok.contentType, "image/png");
  assert.equal(await code(run({ [U]: { status: 302, headers: { location: "https://evil.example/x.jpg" } } })), "host_not_allowed");
  assert.equal(await code(run({ [U]: { status: 302, headers: { location: "http://healthywithdeni.com/x.jpg" } } })), "bad_scheme");
});

test("caps redirects", async () => {
  const routes = { [U]: { status: 302, headers: { location: U } } };
  assert.equal(await code(run(routes, { maxRedirects: 3 })), "too_many_redirects");
});

test("rejects foreign host, plain http, bad status", async () => {
  const f = makeFetch({});
  assert.equal(await code(downloadImage("https://evil.example/a.jpg", { fetchImpl: f, allowedHosts: HOSTS })), "host_not_allowed");
  assert.equal(await code(downloadImage("http://healthywithdeni.com/a.jpg", { fetchImpl: f, allowedHosts: HOSTS })), "bad_scheme");
  assert.equal(f.calls.length, 0, "nothing fetched for rejected hosts");
  assert.equal(await code(run({})), "http_status");
});

test("rejects wrong content-type, oversize (header and streamed) and non-image bytes", async () => {
  assert.equal(await code(run({ [U]: { body: "<html>", headers: { "content-type": "text/html" } } })), "bad_content_type");
  assert.equal(await code(run({ [U]: { body: "x", headers: { "content-type": "image/svg+xml" } } })), "bad_content_type");
  assert.equal(
    await code(run({ [U]: { body: JPEG, headers: { "content-type": "image/jpeg", "content-length": "999999" } } }, { maxBytes: 100 })),
    "too_large"
  );
  assert.equal(await code(run({ [U]: { body: Buffer.alloc(500, 0xff), headers: { "content-type": "image/jpeg" } } }, { maxBytes: 100 })), "too_large");
  assert.equal(await code(run({ [U]: { body: "<html>nope</html>", headers: { "content-type": "image/jpeg" } } })), "bad_content");
});

test("sniffImageType", () => {
  assert.equal(sniffImageType(JPEG), "image/jpeg");
  assert.equal(sniffImageType(Buffer.from("GIF89a....")), "image/gif");
  assert.equal(sniffImageType(Buffer.from("RIFF\0\0\0\0WEBPVP8 ")), "image/webp");
  assert.equal(sniffImageType(Buffer.from("plain text")), null);
});

test("fetchJson enforces allowlist and json content-type, retries transient failures", async () => {
  const api = "https://healthywithdeni.com/wp-json/wp/v2/posts";
  let n = 0;
  const f = makeFetch({
    [api]: () => (++n < 2 ? { status: 503 } : { body: "[1]", headers: { "content-type": "application/json; charset=UTF-8" } }),
  });
  const r = await fetchJson(api, { fetchImpl: f, allowedHosts: HOSTS, retryDelayMs: 1 });
  assert.deepEqual(r.data, [1]);
  await assert.rejects(fetchJson("https://evil.example/x", { fetchImpl: f, allowedHosts: HOSTS, retryDelayMs: 1 }), /not allowlisted/);
  const html = makeFetch({ [api]: { body: "<html>", headers: { "content-type": "text/html" } } });
  await assert.rejects(fetchJson(api, { fetchImpl: html, allowedHosts: HOSTS, retryDelayMs: 1 }), /Expected JSON/);
});
