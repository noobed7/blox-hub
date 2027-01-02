import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import setup from "../../src/test/setup.ts";
import { loadHomePage } from "../lib/wp-pages.mjs";

const { client, closeDb, makeTenant, ready } = setup;
before(() => ready);
after(() => closeDb());

test("the home page is the one named in settings, else \"home\"", async () => {
  const tenant = await makeTenant("home@example.com");
  const add = (slug) =>
    client.query("insert into pages (client_guid, slug, title, theme, status) values ($1, $2, $2, $2, 'published')", [tenant, slug]);
  await add("home");
  await add("start");
  assert.equal((await loadHomePage(client, tenant)).theme, "home");
  await client.query("insert into settings (client_guid, home_slug) values ($1, 'start')", [tenant]);
  assert.equal((await loadHomePage(client, tenant)).theme, "start");
});
