/**
 * Pure planning and database helpers for scripts/apply-look.mjs: apply a "look"
 * file (blog design and block prop changes) to one tenant.
 *
 * Look file:
 *   {
 *     "design": { "preset": "editorial", "colors": { "primary": "10 20% 30%" },
 *                 "parts": { "title": { "base": { "fontSize": 24 } } },
 *                 "types": { "category-tags": { "chip": { "base": { "fontSize": 18 } } } } },
 *     "blocks": [ { "type": "header", "on": "any", "set": { "sticky": true, "styles": { "title": { "base": { "color": "primary" } } } } } ]
 *   }
 * A null design value removes that setting. `on` is "any" (default), "entry"
 * (the single template page of each collection) or "archive" (the list template).
 * "styles" holds the look per named part; "variant" is a block's own layout choice.
 * The rules are the app's own, so run the script with --import tsx.
 */
import settingsTypes from "../../src/types/settings.ts";
import styleModule from "../../src/render/style/index.ts";

const { designSchema } = settingsTypes;
const { blockParts, stylesError } = styleModule;

export const LOOK_KEYS = ["design", "blocks"];
export const BLOCK_KEYS = ["type", "on", "set"];
export const ON_VALUES = ["any", "entry", "archive"];

const isPlain = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

export const parseArgs = (argv) => {
  const out = { apply: false, help: false, file: "", backup: "", clientGuid: "" };
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--apply") out.apply = true;
    else if (arg === "--help" || arg === "-h") out.help = true;
    else if (arg === "--file" || arg === "--backup") {
      const value = argv[++i];
      if (!value || value.startsWith("--")) throw new Error(`${arg} needs a value`);
      out[arg.slice(2)] = value;
    } else if (arg.startsWith("--")) throw new Error(`Unknown option ${arg}`);
    else positional.push(arg);
  }
  out.clientGuid = positional[0] ?? "";
  return out;
};

const rejectUnknown = (obj, allowed, where) => {
  for (const key of Object.keys(obj)) {
    if (!allowed.includes(key)) throw new Error(`${where}: unknown key "${key}" (allowed: ${allowed.join(", ")})`);
  }
};

/** A copy without null values (which mean "remove"), for validation. */
const withoutNulls = (v) =>
  isPlain(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== null).map(([k, x]) => [k, withoutNulls(x)])) : v;

export const validateDesign = (design) => {
  if (!isPlain(design)) throw new Error("design must be an object");
  const parsed = designSchema.safeParse(withoutNulls(design));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new Error(`design.${issue.path.join(".")}: ${issue.message}`);
  }
  return design;
};

/** Validates a parsed look file and fills in defaults. Unknown keys are errors. */
export const validateLook = (look) => {
  if (!isPlain(look)) throw new Error("The look file must be a JSON object");
  rejectUnknown(look, LOOK_KEYS, "look file");
  const design = look.design === undefined ? null : validateDesign(look.design);
  const blocksIn = look.blocks ?? [];
  if (!Array.isArray(blocksIn)) throw new Error("blocks must be an array");
  const blocks = blocksIn.map((b, i) => {
    const where = `blocks[${i}]`;
    if (!isPlain(b)) throw new Error(`${where} must be an object`);
    rejectUnknown(b, BLOCK_KEYS, where);
    if (typeof b.type !== "string" || !b.type) throw new Error(`${where}.type must be a block type such as "header"`);
    const on = b.on ?? "any";
    if (!ON_VALUES.includes(on)) throw new Error(`${where}.on must be one of ${ON_VALUES.join(", ")}`);
    if (!isPlain(b.set) || Object.keys(b.set).length === 0) throw new Error(`${where}.set must be a non-empty object of props`);
    if (b.set.style !== undefined) throw new Error(`${where}.set.style no longer exists; use "styles" with named parts`);
    if (b.set.styles !== undefined) {
      const message = stylesError(blockParts(b.type), withoutNulls(b.set.styles));
      if (message) throw new Error(`${where}.set.styles: ${message}`);
    }
    return { type: b.type, on, set: b.set };
  });
  if (!design && blocks.length === 0) throw new Error("The look file changes nothing (no design, no blocks)");
  return { design, blocks };
};

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Deep merge of plain objects; null removes a key and emptied objects are
 * dropped. Records the changed leaf paths as { path, from, to }.
 */
const mergeDeep = (old, next, prefix, changes) => {
  const out = { ...old };
  for (const [k, v] of Object.entries(next)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (isPlain(v) && (out[k] === undefined || isPlain(out[k]))) {
      const merged = mergeDeep(out[k] ?? {}, v, path, changes);
      if (Object.keys(merged).length) out[k] = merged;
      else delete out[k];
    } else if (v === null) {
      if (out[k] !== undefined) changes.push({ path, from: out[k], to: undefined });
      delete out[k];
    } else {
      if (!same(out[k], v)) changes.push({ path, from: out[k], to: v });
      out[k] = v;
    }
  }
  return out;
};

/** Merges `set` into `props`: "styles" key by key, every other value replaces the old one. */
export const mergeProps = (props, set) => {
  const changes = [];
  const out = { ...props };
  for (const [k, v] of Object.entries(set)) {
    if (k === "styles" && isPlain(v)) {
      const merged = mergeDeep(isPlain(out.styles) ? out.styles : {}, v, "styles", changes);
      if (Object.keys(merged).length) out.styles = merged;
      else delete out.styles;
    } else {
      if (!same(out[k], v)) changes.push({ path: k, from: out[k], to: v });
      out[k] = v;
    }
  }
  return { props: out, changes };
};

const CHILD_PROPS = ["leftContent", "rightContent"];

/** Copies a component tree, calling visit(component) on each (columns included) and using its return value. */
const mapTree = (list, visit) =>
  list.map((c) => {
    if (!isPlain(c)) return c;
    const next = visit(c);
    if (next.sharedId || !isPlain(next.props)) return next;
    const childKeys = CHILD_PROPS.filter((k) => Array.isArray(next.props[k]));
    if (childKeys.length === 0) return next;
    const props = { ...next.props };
    for (const k of childKeys) props[k] = mapTree(next.props[k], visit);
    return { ...next, props };
  });

const label = (c) => `${c.type}${c.id ? `#${c.id}` : ""}`;

/**
 * Plans every change for a tenant without touching the database.
 * state: { pages: [{id,slug,status,content}], shared: [{id,name,type,props}],
 *          entryTemplateIds: [], archiveTemplateIds: [], design }
 */
export const planLook = (look, state) => {
  const entry = new Set(state.entryTemplateIds);
  const archive = new Set(state.archiveTemplateIds);
  const matches = (rule, page) =>
    rule.on === "any" || (rule.on === "entry" ? entry.has(page.id) : archive.has(page.id));

  const pages = [];
  const sharedTouched = new Map(); // shared id -> rule indexes that matched a linked copy
  for (const page of state.pages) {
    const content = Array.isArray(page.content) ? page.content : [];
    const changes = [];
    const next = mapTree(content, (c) => {
      let cur = c;
      look.blocks.forEach((rule, ri) => {
        if (c.type !== rule.type || !matches(rule, page)) return;
        if (c.sharedId) {
          if (!sharedTouched.has(c.sharedId)) sharedTouched.set(c.sharedId, new Set());
          sharedTouched.get(c.sharedId).add(ri);
        }
        const merged = mergeProps(isPlain(cur.props) ? cur.props : {}, rule.set);
        for (const ch of merged.changes) changes.push({ block: label(c), ...ch });
        cur = { ...cur, props: merged.props };
      });
      return cur;
    });
    if (changes.length) pages.push({ id: page.id, slug: page.slug, status: page.status, before: content, after: next, changes });
  }

  const shared = [];
  for (const row of state.shared) {
    let props = row.props;
    const changes = [];
    look.blocks.forEach((rule, ri) => {
      if (row.type !== rule.type) return;
      if (rule.on !== "any" && !sharedTouched.get(row.id)?.has(ri)) return;
      const merged = mergeProps(props, rule.set);
      for (const ch of merged.changes) changes.push({ block: `${row.type} "${row.name}"`, ...ch });
      props = merged.props;
    });
    if (changes.length) shared.push({ id: row.id, name: row.name, type: row.type, before: row.props, after: props, changes });
  }

  let design = null;
  if (look.design) {
    const before = state.design ?? null;
    const changes = [];
    const after = mergeDeep(before ?? {}, look.design, "", changes);
    if (changes.length) design = { before, after: Object.keys(after).length ? after : null, changes };
  }

  return { pages, shared, design };
};

const show = (v) => (v === undefined ? "(unset)" : JSON.stringify(v));

/** Human-readable plan: each page and the changed props, old -> new. */
export const formatPlan = (plan) => {
  const lines = [];
  if (plan.design) {
    lines.push("Blog design");
    for (const c of plan.design.changes) lines.push(`  ${c.path}: ${show(c.from)} -> ${show(c.to)}`);
  }
  for (const p of plan.pages) {
    lines.push(`Page /${p.slug} (${p.status})`);
    for (const c of p.changes) lines.push(`  ${c.block} ${c.path}: ${show(c.from)} -> ${show(c.to)}`);
  }
  for (const s of plan.shared) {
    lines.push(`Shared block ${s.type} "${s.name}"`);
    for (const c of s.changes) lines.push(`  ${c.path}: ${show(c.from)} -> ${show(c.to)}`);
  }
  if (lines.length === 0) lines.push("Nothing to change: every matching value is already set.");
  return lines.join("\n");
};

/** Reads everything the plan needs for one tenant (every query is scoped to it). */
export const loadState = async (client, clientGuid) => {
  const q = async (sql) => (await client.query(sql, [clientGuid])).rows;
  const pages = await q("select id, slug, status, content from pages where client_guid = $1 order by slug, status");
  const shared = await q("select id, name, type, props from shared_blocks where client_guid = $1 order by name");
  const collections = await q("select single_template_page_id, archive_template_page_id from collections where client_guid = $1");
  const settings = await q("select theme_overrides from settings where client_guid = $1");
  return {
    pages,
    shared,
    entryTemplateIds: collections.map((c) => c.single_template_page_id).filter(Boolean),
    archiveTemplateIds: collections.map((c) => c.archive_template_page_id).filter(Boolean),
    design: settings[0]?.theme_overrides ?? null,
  };
};

/** What --apply saves before writing: the previous value of everything the plan changes. */
export const buildBackup = (clientGuid, plan, now = new Date()) => ({
  clientGuid,
  createdAt: now.toISOString(),
  pages: plan.pages.map((p) => ({ id: p.id, slug: p.slug, status: p.status, content: p.before })),
  sharedBlocks: plan.shared.map((s) => ({ id: s.id, name: s.name, props: s.before })),
  design: plan.design ? { previous: plan.design.before } : undefined,
});

/** Writes the plan in one transaction; every statement is scoped to the tenant. */
export const applyPlan = async (client, clientGuid, plan) => {
  await client.query("begin");
  try {
    // Publishing unpublished builder changes later would overwrite what is written here.
    const pending = await client.query(
      `select 1 from shared_blocks where client_guid = $1 and draft_props is not null
       union all select 1 from settings where client_guid = $1 and design_draft is not null`,
      [clientGuid]
    );
    if (pending.rows.length) {
      throw new Error("This blog has unpublished style changes. Publish or discard them in the builder, then run again.");
    }
    for (const p of plan.pages) {
      await client.query(
        "update pages set content = $3::jsonb, edited_on = now() where id = $1 and client_guid = $2",
        [p.id, clientGuid, JSON.stringify(p.after)]
      );
    }
    for (const s of plan.shared) {
      await client.query(
        "update shared_blocks set props = $3::jsonb, updated_at = now() where id = $1 and client_guid = $2",
        [s.id, clientGuid, JSON.stringify(s.after)]
      );
    }
    if (plan.design) {
      await client.query(
        `insert into settings (client_guid, theme_overrides, updated_at) values ($1, $2::jsonb, now())
         on conflict (client_guid) do update set theme_overrides = excluded.theme_overrides, updated_at = now()`,
        [clientGuid, plan.design.after === null ? null : JSON.stringify(plan.design.after)]
      );
    }
    await client.query("commit");
  } catch (err) {
    await client.query("rollback");
    throw err;
  }
};
