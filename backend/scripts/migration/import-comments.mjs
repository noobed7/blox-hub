/**
 * Import WordPress comments from a WordPress blog into `comments`, attached
 * to the matching collection entry. Dry-run by default.
 *
 * node --env-file=.env scripts/migration/import-comments.mjs --tenant <guid> --source-hosts <hosts> --wp-base <url> [--apply]
 */
import { parseCli } from "./lib/args.mjs";
import { importComments } from "./lib/commentsMigration.mjs";
import { connectPg } from "./lib/pgStore.mjs";
import { createWpClient } from "./lib/wp.mjs";

const USAGE = `Usage: import-comments.mjs --tenant <client_guid> [--apply] [--collection recipe]
  --source-hosts example.com,www.example.com --wp-base https://example.com/wp-json/wp/v2
Requires DATABASE_URL.`;

const main = async () => {
  const cli = parseCli(process.argv.slice(2), {
    "wp-base": { type: "string" },
  });
  if (cli.help) return console.log(USAGE);
  if (!cli.values["wp-base"]) throw new Error("--wp-base is required");
  console.log(cli.apply ? "MODE: APPLY (writes enabled)" : "MODE: DRY-RUN (no writes; pass --apply)");
  const { client, store } = await connectPg(process.env.DATABASE_URL, { apply: cli.apply });
  try {
    const wp = createWpClient({ base: cli.values["wp-base"], hosts: cli.hosts });
    const report = await importComments({
      store,
      wp,
      tenant: cli.tenant,
      collectionSlug: cli.collection,
      apply: cli.apply,
      log: (m) => console.log(m),
    });
    console.log("\n=== Comment import report ===");
    console.log(
      JSON.stringify({ ...report, skipped: report.skipped.length, unmatchedPosts: report.unmatchedPosts.length, notes: report.notes.length }, null, 2)
    );
    for (const s of report.skipped) console.log(`  skipped wp comment ${s.wpId}: ${s.reason}`);
    for (const u of report.unmatchedPosts) console.log(`  unmatched post ${u.postId} (${u.slug})`);
    for (const n of report.notes) console.log(`  note wp comment ${n.wpId}: ${n.note}`);
  } finally {
    await client.end();
  }
};

main().catch((err) => {
  console.error("Comment import failed:", err.message);
  process.exit(1);
});
