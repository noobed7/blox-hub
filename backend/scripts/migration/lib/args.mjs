import { parseArgs } from "node:util";

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const DEFAULT_SOURCE_HOSTS = ["healthywithdeni.com", "www.healthywithdeni.com"];

/** Options shared by both scripts. Extra options are merged in by each CLI. */
export const parseCli = (argv, extra = {}) => {
  const { values } = parseArgs({
    args: argv,
    strict: true,
    allowPositionals: false,
    options: {
      tenant: { type: "string" },
      collection: { type: "string", default: "recipe" },
      apply: { type: "boolean", default: false },
      "source-hosts": { type: "string", default: DEFAULT_SOURCE_HOSTS.join(",") },
      help: { type: "boolean", short: "h", default: false },
      ...extra,
    },
  });
  if (values.help) return { help: true, values };
  if (!values.tenant) throw new Error("--tenant <client_guid> is required");
  if (!UUID_RE.test(values.tenant)) throw new Error("--tenant must be a UUID");
  const hosts = values["source-hosts"]
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  if (!hosts.length) throw new Error("--source-hosts must list at least one host");
  for (const h of hosts) {
    if (!/^[a-z0-9.-]+$/.test(h) || h.includes("*")) {
      throw new Error(`Invalid host in --source-hosts: ${h}`);
    }
  }
  return {
    help: false,
    values,
    tenant: values.tenant.toLowerCase(),
    collection: values.collection,
    apply: values.apply,
    hosts,
  };
};

export const positiveInt = (raw, name, fallback) => {
  if (raw === undefined) return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) throw new Error(`--${name} must be a positive integer`);
  return n;
};
