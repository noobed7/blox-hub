/**
 * Copy a blog's remote images into our S3-compatible storage, register
 * them in `media`, and rewrite entry data, categories, pages, shared blocks
 * and settings.
 * Dry-run by default. See scripts/migration/README.md.
 *
 * node --env-file=.env scripts/migration/migrate-images.mjs --tenant <guid> [--apply]
 */
import { parseCli, positiveInt } from "./lib/args.mjs";
import { downloadImage, DEFAULT_LIMITS } from "./lib/download.mjs";
import { migrateMedia } from "./lib/mediaMigration.mjs";
import { connectPg } from "./lib/pgStore.mjs";
import { createS3Storage } from "./lib/s3Storage.mjs";

const USAGE = `Usage: migrate-images.mjs --tenant <client_guid> [--apply] [--collection <slug>]
  [--source-hosts a.com,www.a.com] [--max-bytes 15728640] [--concurrency 4]
Requires DATABASE_URL; with --apply also R2_* vars (R2_PUBLIC_DOMAIN, R2_BUCKET_NAME, ...).`;

const main = async () => {
  const cli = parseCli(process.argv.slice(2), {
    collection: { type: "string" }, // no default here: every collection
    "max-bytes": { type: "string" },
    concurrency: { type: "string" },
  });
  if (cli.help) return console.log(USAGE);
  const maxBytes = positiveInt(cli.values["max-bytes"], "max-bytes", DEFAULT_LIMITS.maxBytes);
  const concurrency = positiveInt(cli.values.concurrency, "concurrency", 4);

  console.log(cli.apply ? "MODE: APPLY (writes enabled)" : "MODE: DRY-RUN (no writes; pass --apply)");
  const { client, store } = await connectPg(process.env.DATABASE_URL, { apply: cli.apply });
  try {
    const storage = cli.apply ? await createS3Storage() : null;
    const report = await migrateMedia({
      store,
      storage,
      download: (url) => downloadImage(url, { allowedHosts: cli.hosts, maxBytes }),
      tenant: cli.tenant,
      collectionSlug: cli.collection,
      apply: cli.apply,
      publicDomain: process.env.R2_PUBLIC_DOMAIN,
      hosts: cli.hosts,
      concurrency,
      log: (m) => console.log(m),
    });
    console.log("\n=== Image migration report ===");
    console.log(JSON.stringify({ ...report, failed: report.failed.length }, null, 2));
    for (const f of report.failed) console.log(`  FAILED ${f.url}: ${f.error}`);
    if (report.failed.length) {
      console.log("Some images failed; rerun to retry them (completed ones are skipped).");
      process.exitCode = 2;
    }
  } finally {
    await client.end();
  }
};

main().catch((err) => {
  console.error("Image migration failed:", err.message);
  process.exit(1);
});
