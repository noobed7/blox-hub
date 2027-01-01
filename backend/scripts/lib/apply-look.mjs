/**
 * Pure planning and database helpers for scripts/apply-look.mjs: apply a "look"
 * file (theme overrides and block prop changes) to one tenant.
 *
 * Look file:
 *   {
 *     "theme":  { "colors": { "primary": "10 20% 30%" }, "fonts": { "heading": "serif", "bodyWeight": 300 } },
 *     "blocks": [ { "type": "header", "on": "any", "set": { "sticky": true, "style": { "padding": 8 } } } ]
 *   }
 * A null theme value removes that override. `on` is "any" (default), "entry"
 * (the single template page of each collection) or "archive" (the list template).
 * "style" is the universal style object; a block's own look (pills, dashed,
 * numbers, ...) is "variant".
 */

export const LOOK_KEYS = ["theme", "blocks"];
export const BLOCK_KEYS = ["type", "on", "set"];
export const ON_VALUES = ["any", "entry", "archive"];

// Keep in step with backend/src/render/themes.ts (a test checks this).
export const THEME_COLOR_KEYS = ["primary", "secondary", "background", "text", "accent"];
export const THEME_FONT_KEYS = ["serif", "sans-serif", "literata", "jost", "playfair"];
export const THEME_FONT_SLOTS = ["heading", "body", "ui"];
export const THEME_BODY_WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900];

const NUM = "\\d{1,3}(?:\\.\\d{1,2})?";
const HSL = new RegExp(`^(${NUM}) (${NUM})% (${NUM})%$`);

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

const checkHsl = (value, where) => {
  const m = typeof value === "string" ? HSL.exec(value) : null;
  if (!m || Number(m[1]) > 360 || Number(m[2]) > 100 || Number(m[3]) > 100) {
    throw new Error(`${where}: colours must look like "H S% L%" (hue 0-360, percentages 0-100), got ${JSON.stringify(value)}`);
  }
};

const rejectUnknown = (obj, allowed, where) => {
  for (const key of Object.keys(obj)) {
    if (!allowed.includes(key)) throw new Error(`${where}: unknown key "${key}" (allowed: ${allowed.join(", ")})`);
  }
};

/** Validates the theme part of a look file; null values mean "remove this override". */
export const validateTheme = (theme) => {
  if (!isPlain(theme)) throw new Error("theme must be an object");
  rejectUnknown(theme, ["colors", "fonts"], "theme");
  if (theme.colors !== undefined) {
    if (!isPlain(theme.colors)) throw new Error("theme.colors must be an object");
    rejectUnknown(theme.colors, THEME_COLOR_KEYS, "theme.colors");
    for (const [k, v] of Object.entries(theme.colors)) if (v !== null) checkHsl(v, `theme.colors.${k}`);
  }
  if (theme.fonts !== undefined) {
    if (!isPlain(theme.fonts)) throw new Error("theme.fonts must be an object");
    rejectUnknown(theme.fonts, [...THEME_FONT_SLOTS, "bodyWeight"], "theme.fonts");
    for (const [k, v] of Object.entries(theme.fonts)) {
      if (v === null) continue;
      if (k === "bodyWeight") {
        if (!THEME_BODY_WEIGHTS.includes(v)) throw new Error(`theme.fonts.bodyWeight must be one of ${THEME_BODY_WEIGHTS.join(", ")}`);
      } else if (!THEME_FONT_KEYS.includes(v)) {
        throw new Error(`theme.fonts.${k} must be one of ${THEME_FONT_KEYS.join(", ")}`);
      }
    }
  }
  return theme;
};

/** Validates a parsed look file and fills in defaults. Unknown keys are errors. */
export const validateLook = (look) => {
  if (!isPlain(look)) throw new Error("The look file must be a JSON object");
  rejectUnknown(look, LOOK_KEYS, "look file");
  const theme = look.theme === undefined ? null : validateTheme(look.theme);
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
    if (b.set.style !== undefined && !isPlain(b.set.style)) {
      throw new Error(`${where}.set.style must be an object; to pick a block's look use "variant"`);
    }
    return { type: b.type, on, set: b.set };
  });
  if (!theme && blocks.length === 0) throw new Error("The look file changes nothing (no theme, no blocks)");
  return { theme, blocks };
};

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Merges `set` into `props`. Plain objects under "style" are merged key by key
 * (recursively); every other value replaces the old one. Returns the new props
 * and the changed leaf paths as { path, from, to }.
 */
export const mergeProps = (props, set) => {
  const changes = [];
  const mergeStyle = (oldObj, newObj, prefix) => {
    const out = { ...oldObj };
    for (const [k, v] of Object.entries(newObj)) {
      const path = `${prefix}.${k}`;
      if (isPlain(v) && isPlain(out[k])) out[k] = mergeStyle(out[k], v, path);
      else {
        if (!same(out[k], v)) changes.push({ path, from: out[k], to: v });
        out[k] = v;
      }
    }
    return out;
  };
  const out = { ...props };
  for (const [k, v] of Object.entries(set)) {
    if (k === "style" && isPlain(v) && (out.style === undefined || isPlain(out.style))) {
      out.style = mergeStyle(out.style ?? {}, v, "style");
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
 *          entryTemplateIds: [], archiveTemplateIds: [], themeOverrides }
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

  let theme = null;
  if (look.theme) {
    const before = state.themeOverrides ?? null;
    const after = { colors: { ...(before?.colors ?? {}) }, fonts: { ...(before?.fonts ?? {}) } };
    const changes = [];
    for (const group of ["colors", "fonts"]) {
      for (const [k, v] of Object.entries(look.theme[group] ?? {})) {
        const old = after[group][k];
        if (v === null) delete after[group][k];
        else after[group][k] = v;
        if (!same(old, v ?? undefined)) changes.push({ path: `${group}.${k}`, from: old, to: v === null ? undefined : v });
      }
      if (Object.keys(after[group]).length === 0) delete after[group];
    }
    if (changes.length) theme = { before, after: Object.keys(after).length ? after : null, changes };
  }

  return { pages, shared, theme };
};

const show = (v) => (v === undefined ? "(unset)" : JSON.stringify(v));

/** Human-readable plan: each page and the changed props, old -> new. */
export const formatPlan = (plan) => {
  const lines = [];
  if (plan.theme) {
    lines.push("Theme overrides");
    for (const c of plan.theme.changes) lines.push(`  ${c.path}: ${show(c.from)} -> ${show(c.to)}`);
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
    themeOverrides: settings[0]?.theme_overrides ?? null,
  };
};

/** What --apply saves before writing: the previous value of everything the plan changes. */
export const buildBackup = (clientGuid, plan, now = new Date()) => ({
  clientGuid,
  createdAt: now.toISOString(),
  pages: plan.pages.map((p) => ({ id: p.id, slug: p.slug, status: p.status, content: p.before })),
  sharedBlocks: plan.shared.map((s) => ({ id: s.id, name: s.name, props: s.before })),
  themeOverrides: plan.theme ? { previous: plan.theme.before } : undefined,
});

/** Writes the plan in one transaction; every statement is scoped to the tenant. */
export const applyPlan = async (client, clientGuid, plan) => {
  await client.query("begin");
  try {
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
    if (plan.theme) {
      await client.query(
        `insert into settings (client_guid, theme_overrides, updated_at) values ($1, $2::jsonb, now())
         on conflict (client_guid) do update set theme_overrides = excluded.theme_overrides, updated_at = now()`,
        [clientGuid, plan.theme.after === null ? null : JSON.stringify(plan.theme.after)]
      );
    }
    await client.query("commit");
  } catch (err) {
    await client.query("rollback");
    throw err;
  }
};
