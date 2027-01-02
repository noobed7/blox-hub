/**
 * Applies a "look" file to one blog: the blog design and block prop
 * changes (merged into matching blocks on all of the tenant's pages, including
 * nested column content, and into matching shared blocks so linked copies do
 * not revert). The look is data; nothing blog-specific lives in this script.
 *
 * Safety:
 *  - Dry run by default: prints each page and the changed props (old -> new).
 *  - --apply first writes the previous values to a backup JSON file, then
 *    writes everything in one transaction.
 *  - Only rows of the given tenant are read or written.
 *
 * Usage (from backend/):
 *   node --env-file=.env --import tsx scripts/apply-look.mjs <clientGuid> --file look.json            # dry run
 *   node --env-file=.env --import tsx scripts/apply-look.mjs <clientGuid> --file look.json --apply
 *   add --backup <path> to choose the backup file (default: apply-look-backup-<time>.json here)
 */
import pg from "pg";
import { readFileSync, writeFileSync } from "node:fs";
import { applyPlan, buildBackup, formatPlan, loadState, parseArgs, planLook, validateLook } from "./lib/apply-look.mjs";

const USAGE = `Usage: node --env-file=.env --import tsx scripts/apply-look.mjs <clientGuid> --file <look.json> [--apply] [--backup <path>]`;

const main = async () => {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(USAGE);
    return;
  }
  if (!args.clientGuid || !args.file) throw new Error(USAGE);
  const look = validateLook(JSON.parse(readFileSync(args.file, "utf8")));

  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const local = url.includes("localhost") || url.includes("127.0.0.1");
  const client = new pg.Client({ connectionString: url, ssl: local ? false : { rejectUnauthorized: false } });
  await client.connect();
  try {
    const plan = planLook(look, await loadState(client, args.clientGuid));
    console.log(formatPlan(plan));
    const total = plan.pages.length + plan.shared.length + (plan.design ? 1 : 0);
    if (!args.apply) {
      console.log(`\nDry run: ${total} item(s) would change. Re-run with --apply to write.`);
      return;
    }
    if (total === 0) return;
    const file = args.backup || `apply-look-backup-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
    writeFileSync(file, JSON.stringify(buildBackup(args.clientGuid, plan), null, 2), { flag: "wx" });
    console.log(`\nBackup written to ${file}`);
    await applyPlan(client, args.clientGuid, plan);
    console.log(`Applied ${total} item(s).`);
  } finally {
    await client.end();
  }
};

main().catch((err) => {
  console.error(err.message || err);
  process.exitCode = 1;
});
