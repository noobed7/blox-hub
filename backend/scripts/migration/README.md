# WordPress migration scripts

Set the source blog first: `H=example.com,www.example.com` and `W=https://example.com/wp-json/wp/v2`.

Run all commands from `backend/`. Every script needs `--tenant <client_guid>`
and is a **dry-run unless `--apply` is passed**. Env comes from your shell or
`node --env-file=<file>` (the scripts never read env files themselves).

| Script | Purpose |
| --- | --- |
| `../import-wp-recipes.mjs` | Existing content import (categories, entries). Hot-links images. |
| `migrate-images.mjs` | Copy images into R2/MinIO, register in `media`, rewrite entries/categories/pages/shared blocks/settings. |
| `import-comments.mjs` | Import WP comments (with replies and the commenter's website) into `comments`, attached to entries. Re-run after `db:migrate` to fill websites of comments imported earlier. |
| `add-tags.mjs` | Add the WP tags to already imported recipes (matched by slug/title). Only adds; never removes or overwrites. Dry-run by default. |

## Order

```bash
T=<tenant client_guid>
node --env-file=.env --import tsx scripts/import-wp-recipes.mjs $T --wp-base=$W  # if not already done
node --env-file=.env scripts/migration/migrate-images.mjs --tenant $T --source-hosts $H  # dry-run
node --env-file=.env scripts/migration/migrate-images.mjs --tenant $T --apply --source-hosts $H
node --env-file=.env scripts/migration/import-comments.mjs --tenant $T --source-hosts $H --wp-base $W  # dry-run
node --env-file=.env scripts/migration/import-comments.mjs --tenant $T --apply --source-hosts $H --wp-base $W
node --env-file=.env scripts/migration/add-tags.mjs --tenant $T --source-hosts $H --wp-base $W  # dry-run
node --env-file=.env scripts/migration/add-tags.mjs --tenant $T --apply --source-hosts $H --wp-base $W
```

Re-running `import-wp-recipes.mjs` overwrites entry `data` with hot-linked
URLs again; just re-run `migrate-images.mjs --apply` afterwards (already
uploaded images are reused, nothing is re-downloaded).

## Environment

- `DATABASE_URL` (both scripts).
- `--apply` for images additionally: `R2_BUCKET_NAME`, `R2_ACCESS_KEY_ID`,
  `R2_SECRET_ACCESS_KEY`, `R2_PUBLIC_DOMAIN`, and `R2_ENDPOINT` (MinIO) or
  `R2_ACCOUNT_ID` (R2); optional `R2_REGION`. Same meaning as `src/lib/config.ts`.
  Use the same `R2_PUBLIC_DOMAIN` the app uses, since media URLs are
  `${R2_PUBLIC_DOMAIN}/${objectKey}` (as `mediaService.saveMedia`).
- Dry-run never touches storage; it only reads the DB (session forced
  `default_transaction_read_only`) and does not download anything.

## Options

Common: `--collection <slug>` (comments and tags default to `recipe`; images default to
every collection), `--source-hosts <hosts>`
(the only hosts any request may hit, including every redirect hop; https only).
Images: `--max-bytes 15728640`, `--concurrency 4`. Comments: `--wp-base <url>`.

## Images: behaviour

- Scans, for the given tenant only: `collection_entries.data` (every collection unless
  `--collection` is given), `categories.image` and `.description`, `pages.content` (all
  pages and templates, draft and published), `shared_blocks.props`, and
  `settings.site_icon` and the blog design (`settings.theme_overrides`). Strings are
  searched at any depth, so rich HTML `src`/`srcset`/`href` and blocks nested in
  two-column layouts are included. It looks for URLs on the source hosts
  under `/wp-content/uploads/`. Each distinct URL (WP size variants like `-300x200` are
  distinct files) becomes one object.
- Object key `uploads/<tenant>/wp-<sha256(url)[:32]><ext>` is deterministic, so it
  passes `verifyMediaOwnership` and reruns find the same object/row. `media.metadata`
  gets `filename`, `mimeType`, `size` (no schema change).
- Resumable: media row exists -> reuse; object exists in storage but no row -> register
  it (no re-download); else download, upload, register. DB rows are rewritten only after
  their images succeed; a failed image keeps its original URL and is listed in the
  report (exit code 2); rerun retries just those.
- Row updates are optimistic (`WHERE <column> = <value read>`), so a concurrent admin edit
  is skipped (`rowsSkippedConflict`) rather than overwritten; rerun to pick it up.
  `edited_on`/`updated_at` are left untouched.
- Not covered: relative URLs (`/wp-content/...`), URLs proxied through another host
  (e.g. `i0.wp.com/<host>/...`), comments (shown as plain
  text, no avatars are stored) and rows already in `media`.
- Download safety: https + allowlisted host on every redirect (max 5), declared
  content-type must be jpeg/png/gif/webp/avif (SVG rejected), 15 MiB cap checked on
  header and while streaming, magic bytes must match an image; stored type is the sniffed one.

## Comments: behaviour

- WP public API `/posts` and `/comments` (paginated). Post -> entry by slug
  (percent-decoded, transliterated exactly like the importer; falls back to title slug).
  Unmatched posts are listed.
- Inserted with `entry_id` = entry, `page_id` = the collection's
  `single_template_page_id`, `status = approved` (the public API only returns approved),
  `email = ''` (never invented; same as guest comments), plain-text content (tags
  stripped, `<br>`/`</p>` -> newlines, entities decoded), author from `author_name`
  (`Anonymous` if blank), `created_on` = `date_gmt` (UTC, like drizzle writes it).
- One level of threading: replies to replies attach to the top-level ancestor
  (matches "Cannot reply to a reply"); orphaned parents become top-level (listed in `notes`).
- Idempotency: `comments` has no external id column, so a comment counts as present if
  (entry, author, created_on, content) already exists. Each entry is imported in one
  transaction. Do not run two `--apply` runs concurrently. Editing an imported
  comment's text will cause a duplicate on rerun.

## Tests

```bash
node --import tsx --test "scripts/migration/test/*.test.mjs"
```

Uses fixtures, in-memory fake store/storage/fetch and an in-memory Postgres (PGlite,
with the real migrations) for the SQL; no network, database server or env needed.
