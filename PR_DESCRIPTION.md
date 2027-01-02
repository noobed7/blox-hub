Makes the builder ready to move an existing recipe blog onto it: content import, phone-first editing, one blog-wide design and safe publishing.

## Changes
- Admin connected to the real API; collections, entries, categories, custom domains, comments
- Recipes: structured recipe block and editor, search, draft preview, structured data, sitemap, RSS, old-address redirects
- Newsletter sign-ups and contact messages stored and shown in the admin
- Builder: shared blocks, copying blocks between pages, phone layouts
- One design for the blog, with per-part styling for block types and single blocks
- Size and layout controls for pictures and cards, separate for phone and computer
- "Save draft" no longer changes what visitors see, including shared blocks and blog-wide styles; templates go live on publish
- A new page can no longer overwrite an existing page with the same address
- Import scripts for recipes, pages, photos, comments and tags (dry run by default)

## Before deploying
- Run `npm run db:migrate` with the new code (SQL migrations 0010 to 0024, then data migrations). Back up first.
- Removed blocks ("Blog Posts", "Recipe Card") and old style and size settings are converted by the migration. Templates saved in a browser are not.
- Category tiles and recipe cards are now narrower by default on computers.
- Production serves only `verified` domains. Make sure `FRONTEND_URL` has no broad wildcard.
- New optional variables `R2_ENDPOINT` and `R2_REGION`.
- Follow `LAUNCH_CHECKLIST.md`.

## Testing
Backend: 238 tests and type check pass. Admin: 74 tests and type check pass. A production build of the backend succeeded with dummy settings, before the last four commits. Parts of the builder and public pages were checked in browser emulation at phone and desktop widths; the latest draft-saving and size controls were not checked in the builder. Not tried on a real phone. Import scripts for photos have only run on fake data.

## Known gaps
- Subscribers are stored only; nothing sends email, and no old subscribers are imported.
- No email notification for comments or messages.
- "Previously approved" comment auto-approval trusts an unverified email address.
- Rate limits are per server instance.
- An unverified domain claim still blocks other tenants from adding that domain.
- No autosave in the recipe editor.
