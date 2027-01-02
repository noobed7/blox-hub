import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import setup from "../../src/test/setup.ts";
import settingsTypes from "../../src/types/settings.ts";
import {
  applyPlan, buildBackup, formatPlan, loadState, mergeProps, parseArgs, planLook, validateLook,
} from "../lib/apply-look.mjs";

const { designSchema } = settingsTypes;
const { client, closeDb, makeTenant, ready } = setup;
before(() => ready);
after(() => closeDb());

const block = (type, props, extra = {}) => ({ id: `${type}-1`, type, props, order: 0, ...extra });

const addPage = async (tenant, slug, content, status = "published") => {
  const { rows } = await client.query(
    "insert into pages (client_guid, slug, title, content, status) values ($1, $2, $2, $3::jsonb, $4) returning id",
    [tenant, slug, JSON.stringify(content), status]
  );
  return rows[0].id;
};
const pageContent = async (id) => (await client.query("select content from pages where id = $1", [id])).rows[0].content;

test("parseArgs: dry run by default, --file needs a value, unknown options are rejected", () => {
  const a = parseArgs(["t", "--file", "look.json"]);
  assert.deepEqual([a.clientGuid, a.file, a.apply], ["t", "look.json", false]);
  assert.equal(parseArgs(["t", "--file", "x", "--apply"]).apply, true);
  assert.throws(() => parseArgs(["t", "--file"]), /needs a value/);
  assert.throws(() => parseArgs(["t", "--force"]), /Unknown option/);
});

test("validateLook rejects unknown keys and bad values, and defaults on to any", () => {
  assert.throws(() => validateLook({ themes: {} }), /unknown key "themes"/);
  assert.throws(() => validateLook({ blocks: [{ type: "header", set: { a: 1 }, extra: 1 }] }), /unknown key "extra"/);
  assert.throws(() => validateLook({ blocks: [{ type: "header", on: "home", set: { a: 1 } }] }), /on must be/);
  assert.throws(() => validateLook({ blocks: [{ type: "header", set: {} }] }), /non-empty/);
  assert.throws(() => validateLook({}), /changes nothing/);
  assert.throws(() => validateLook({ design: { colors: { primary: "red" } } }), /H S% L%/);
  assert.throws(() => validateLook({ design: { colors: { primary: "1 2% 3%; x" } } }), /H S% L%/);
  assert.throws(() => validateLook({ design: { fonts: { heading: "Comic Sans" } } }), /design\.fonts\.heading/);
  assert.throws(() => validateLook({ design: { fonts: { bodyWeight: 350 } } }), /bodyWeight/);
  assert.throws(() => validateLook({ design: { other: {} } }), /other/);
  assert.throws(() => validateLook({ design: { types: { header: { title: { base: { color: "red;}" } } } } } }), /invalid value/);
  assert.throws(() => validateLook({ blocks: [{ type: "header", set: { style: { a: 1 } } }] }), /no longer exists/);
  assert.throws(() => validateLook({ blocks: [{ type: "header", set: { styles: { chip: {} } } }] }), /unknown part/);
  assert.equal(validateLook({ blocks: [{ type: "header", set: { a: 1 } }] }).blocks[0].on, "any");
});

test("mergeProps merges styles key by key, null removes, other values are replaced", () => {
  const { props, changes } = mergeProps(
    { sticky: false, links: [1], styles: { title: { base: { fontSize: 20, fontWeight: 300 } }, link: { base: { fontSize: 12 } } } },
    { sticky: false, links: [2], styles: { title: { base: { fontSize: 24, fontWeight: null } }, link: { base: { fontSize: null } } } }
  );
  assert.deepEqual(props, { sticky: false, links: [2], styles: { title: { base: { fontSize: 24 } } } });
  assert.deepEqual(changes.map((c) => c.path), ["links", "styles.title.base.fontSize", "styles.title.base.fontWeight", "styles.link.base.fontSize"]);
});

test("planLook reaches nested column content, skips other types and leaves unchanged pages out", async () => {
  const tenant = await makeTenant("look-nested@example.com");
  await addPage(tenant, "a", [
    block("header", { sticky: false }),
    block("two-column-layout", { leftContent: [block("widget", { size: "s" })], rightContent: [{ ...block("widget", { size: "s" }), id: "w2" }] }),
  ]);
  await addPage(tenant, "b", [block("header", { sticky: true })]);
  const look = validateLook({ blocks: [{ type: "header", set: { sticky: true } }, { type: "widget", set: { size: "l" } }] });
  const plan = planLook(look, await loadState(client, tenant));
  assert.deepEqual(plan.pages.map((p) => p.slug), ["a"]);
  const after = plan.pages[0].after;
  assert.equal(after[0].props.sticky, true);
  assert.equal(after[1].props.leftContent[0].props.size, "l");
  assert.equal(after[1].props.rightContent[0].props.size, "l");
  assert.equal(plan.pages[0].before[0].props.sticky, false, "the input is not mutated");
  const text = formatPlan(plan);
  assert.match(text, /Page \/a \(published\)/);
  assert.match(text, /header#header-1 sticky: false -> true/);
  assert.match(text, /widget#w2 size: "s" -> "l"/);
});

test("on: entry and archive target only the collection templates", async () => {
  const tenant = await makeTenant("look-on@example.com");
  const single = await addPage(tenant, "single-template", [block("header", { v: 0 })]);
  const archive = await addPage(tenant, "archive-template", [block("header", { v: 0 })]);
  const other = await addPage(tenant, "other", [block("header", { v: 0 })]);
  await client.query(
    "insert into collections (client_guid, name, name_plural, slug, base_path, single_template_page_id, archive_template_page_id) values ($1, 'Item', 'Items', 'item', 'items', $2, $3)",
    [tenant, single, archive]
  );
  const state = await loadState(client, tenant);
  const run = (on) => planLook(validateLook({ blocks: [{ type: "header", on, set: { v: 1 } }] }), state).pages.map((p) => p.id).sort();
  assert.deepEqual(run("entry"), [single]);
  assert.deepEqual(run("archive"), [archive]);
  assert.deepEqual(run("any"), [single, archive, other].sort());
});

test("shared blocks are updated so linked copies do not revert; on limits them to linked templates", async () => {
  const tenant = await makeTenant("look-shared@example.com");
  const sharedRow = async (name) =>
    (await client.query("insert into shared_blocks (client_guid, name, type, props) values ($1, $2, 'header', $3::jsonb) returning id", [tenant, name, JSON.stringify({ styles: { title: { base: { fontSize: 20 } } }, sticky: false })])).rows[0].id;
  const usedOnEntry = await sharedRow("entry header");
  const usedElsewhere = await sharedRow("plain header");
  const single = await addPage(tenant, "single", [block("header", { styles: { title: { base: { fontSize: 20 } } }, sticky: false }, { sharedId: usedOnEntry })]);
  await client.query("insert into collections (client_guid, name, name_plural, slug, base_path, single_template_page_id) values ($1, 'Item', 'Items', 'item', 'items', $2)", [tenant, single]);
  await addPage(tenant, "plain", [block("header", { styles: { title: { base: { fontSize: 20 } } }, sticky: false }, { sharedId: usedElsewhere })]);

  const state = await loadState(client, tenant);
  const set = { sticky: true, styles: { title: { base: { fontWeight: 300 } } } };
  const entryPlan = planLook(validateLook({ blocks: [{ type: "header", on: "entry", set }] }), state);
  assert.deepEqual(entryPlan.shared.map((s) => s.id), [usedOnEntry]);
  assert.deepEqual(entryPlan.pages[0].after[0].props, { styles: { title: { base: { fontSize: 20, fontWeight: 300 } } }, sticky: true });
  assert.equal(entryPlan.pages[0].after[0].sharedId, usedOnEntry);
  const anyPlan = planLook(validateLook({ blocks: [{ type: "header", set }] }), state);
  assert.deepEqual(anyPlan.shared.map((s) => s.id).sort(), [usedOnEntry, usedElsewhere].sort());
});

test("applyPlan writes pages, shared blocks and design in one go, only for this tenant, and a failure rolls everything back", async () => {
  const tenant = await makeTenant("look-apply@example.com");
  const bystander = await makeTenant("look-bystander@example.com");
  const mine = await addPage(tenant, "p", [block("header", { sticky: false })]);
  const theirs = await addPage(bystander, "p", [block("header", { sticky: false })]);
  await client.query("insert into shared_blocks (client_guid, name, type, props) values ($1, 's', 'header', '{\"sticky\":false}')", [bystander]);
  await client.query("insert into settings (client_guid, theme_overrides) values ($1, $2::jsonb)", [tenant, JSON.stringify({ colors: { accent: "1 2% 3%" }, fonts: { ui: "jost" } })]);

  const look = validateLook({
    design: { colors: { primary: "10 20% 30%", accent: null }, fonts: { bodyWeight: 300 } },
    blocks: [{ type: "header", set: { sticky: true } }],
  });
  const plan = planLook(look, await loadState(client, tenant));
  assert.match(formatPlan(plan), /colors\.accent: "1 2% 3%" -> \(unset\)/);
  const backup = buildBackup(tenant, plan);
  assert.equal(backup.pages[0].content[0].props.sticky, false);
  assert.deepEqual(backup.design.previous, { colors: { accent: "1 2% 3%" }, fonts: { ui: "jost" } });

  await applyPlan(client, tenant, plan);
  assert.equal((await pageContent(mine))[0].props.sticky, true);
  assert.equal((await pageContent(theirs))[0].props.sticky, false);
  assert.equal((await client.query("select props from shared_blocks where client_guid = $1", [bystander])).rows[0].props.sticky, false);
  const stored = (await client.query("select theme_overrides from settings where client_guid = $1", [tenant])).rows[0].theme_overrides;
  assert.deepEqual(stored, { colors: { primary: "10 20% 30%" }, fonts: { ui: "jost", bodyWeight: 300 } });
  assert.ok(designSchema.safeParse(stored).success);

  // Second run changes nothing.
  assert.equal(planLook(look, await loadState(client, tenant)).pages.length, 0);

  // A failing write rolls the whole plan back.
  const broken = { pages: [{ id: mine, after: [block("header", { sticky: "rolled back" })] }, { id: "not-a-uuid", after: [] }], shared: [], design: null };
  await assert.rejects(applyPlan(client, tenant, broken));
  assert.equal((await pageContent(mine))[0].props.sticky, true);
});

test("a design-only look creates the settings row when the tenant has none", async () => {
  const tenant = await makeTenant("look-theme-only@example.com");
  const plan = planLook(validateLook({ design: { fonts: { heading: "playfair" } } }), await loadState(client, tenant));
  await applyPlan(client, tenant, plan);
  const row = (await client.query("select theme_overrides from settings where client_guid = $1", [tenant])).rows[0];
  assert.deepEqual(row.theme_overrides, { fonts: { heading: "playfair" } });
});

test("applyPlan refuses while the blog has unpublished builder changes", async () => {
  const tenant = await makeTenant("look-pending@example.com");
  await client.query("insert into settings (client_guid, design_draft) values ($1, '{}'::jsonb)", [tenant]);
  const plan = planLook(validateLook({ design: { fonts: { heading: "playfair" } } }), await loadState(client, tenant));
  await assert.rejects(applyPlan(client, tenant, plan), /unpublished style changes/);
  const row = (await client.query("select theme_overrides from settings where client_guid = $1", [tenant])).rows[0];
  assert.equal(row.theme_overrides, null);
});
