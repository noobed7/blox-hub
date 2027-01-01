/**
 * Adds the WordPress tags of a WordPress blog to recipes that are already
 * imported. Matches posts to entries by slug/title, only ever adds tags (never
 * removes or overwrites anything). Dry-run by default; re-runnable.
 *
 * node --env-file=.env scripts/migration/add-tags.mjs --tenant <guid> --source-hosts <hosts> --wp-base <url> [--apply]
 */
import { parseCli } from "./lib/args.mjs";
import { addTags } from "./lib/tagsMigration.mjs";
import { connectPg } from "./lib/pgStore.mjs";
import { createWpClient } from "./lib/wp.mjs";

const USAGE = `Usage: add-tags.mjs --tenant <client_guid> [--apply] [--collection recipe]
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
    const report = await addTags({
      store,
      wp,
      tenant: cli.tenant,
      collectionSlug: cli.collection,
      apply: cli.apply,
      log: (m) => console.log(m),
    });
    console.log("\n=== Tag import report ===");
    console.log(JSON.stringify({ ...report, unmatchedPosts: report.unmatchedPosts.length }, null, 2));
    for (const u of report.unmatchedPosts) console.log(`  unmatched post ${u.postId} (${u.slug})`);
  } finally {
    await client.end();
  }
};

main().catch((err) => {
  console.error("Tag import failed:", err.message);
  process.exit(1);
});
