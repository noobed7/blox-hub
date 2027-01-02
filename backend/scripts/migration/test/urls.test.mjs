import test from "node:test";
import assert from "node:assert/strict";
import { collectUrls, objectKeyFor, rewriteValue, normalizeSourceUrl, extOf } from "../lib/urls.mjs";
import { HOSTS, TENANT } from "./helpers.mjs";

const U1 = "https://healthywithdeni.com/wp-content/uploads/2020/01/a.jpg";
const U2 = "https://www.healthywithdeni.com/wp-content/uploads/2020/01/a-300x200.jpg";

test("rewrites plain fields, html src/srcset and nested props; leaves foreign hosts alone", () => {
  const data = {
    picture: U1,
    image: U1,
    body: `<p><img src="${U1}" srcset="${U1} 1024w, ${U2} 300w" alt="x"></p><a href="https://evil.com/wp-content/uploads/x.jpg">k</a>
      <img src='http://healthywithdeni.com/wp-content/uploads/2020/01/a.jpg'>`,
    nested: [{ props: { src: `//healthywithdeni.com/wp-content/uploads/2020/01/a.jpg` } }],
    other: "https://i0.wp.com/healthywithdeni.com/wp-content/uploads/2020/01/a.jpg",
    n: 3,
  };
  const { value, changed } = rewriteValue(data, HOSTS, (u) => (u.endsWith("a.jpg") ? "NEW1" : "NEW2"));
  assert.ok(changed);
  assert.equal(value.picture, "NEW1");
  assert.match(value.body, /src="NEW1" srcset="NEW1 1024w, NEW2 300w"/);
  assert.match(value.body, /src='NEW1'/);
  assert.match(value.body, /evil\.com/);
  assert.equal(value.nested[0].props.src, "NEW1");
  assert.equal(value.other, data.other);
  assert.equal(value.n, 3);
  assert.match(data.picture, /^https:\/\/healthywithdeni/, "input not mutated");
});

test("collectUrls normalizes and dedupes; trailing prose punctuation is not part of the url", () => {
  const set = collectUrls({ a: `see ${U1}. and ${U1}, ok`, b: `http://healthywithdeni.com/wp-content/uploads/2020/01/a.jpg` }, HOSTS);
  assert.deepEqual([...set], [U1]);
});

test("rewriting is idempotent and unresolved urls stay", () => {
  const first = rewriteValue({ x: U1 }, HOSTS, () => "https://cdn.example.test/k.jpg");
  const second = rewriteValue(first.value, HOSTS, () => "https://cdn.example.test/other.jpg");
  assert.equal(second.changed, false);
  assert.equal(rewriteValue({ x: U1 }, HOSTS, () => undefined).changed, false);
});

test("objectKeyFor is deterministic, www/http-insensitive and tenant scoped", () => {
  const a = objectKeyFor(TENANT, normalizeSourceUrl(U1));
  const b = objectKeyFor(TENANT, normalizeSourceUrl("http://www.healthywithdeni.com/wp-content/uploads/2020/01/a.jpg#f"));
  assert.equal(a, b);
  assert.match(a, new RegExp(`^uploads/${TENANT}/wp-[0-9a-f]{32}\\.jpg$`));
  assert.notEqual(a, objectKeyFor(TENANT, normalizeSourceUrl(U2)));
  assert.equal(extOf("https://healthywithdeni.com/wp-content/uploads/x.svg"), null);
  assert.throws(() => objectKeyFor(TENANT, "https://healthywithdeni.com/wp-content/uploads/x.svg"));
});
