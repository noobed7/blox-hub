# Launch checklist: healthywithdeni.com

Steps that need account access, secrets or a person. Do them in order.

## 1. Code

- [ ] Push `feat/wire-comments-settings`, merge its PR.
- [ ] Push `feat/launch-readiness`, open a PR against `master` (text in `PR_DESCRIPTION.md`), review and merge.
- [ ] Commit the updated `.env.example` files (add `R2_ENDPOINT`, `R2_REGION`).

## 2. Hosting and secrets

- [ ] Create production Postgres and a Cloudflare R2 bucket with a public domain.
- [ ] Set backend variables in Vercel: `AUTH_SECRET` (32+ characters), `AUTH_GOOGLE_ID`,
      `AUTH_GOOGLE_SECRET`, `DATABASE_URL` (and `DATABASE_SSL` if your host needs it),
      `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_ACCOUNT_ID`, `R2_BUCKET_NAME`,
      `R2_PUBLIC_DOMAIN`, `PUBLIC_URL` (admin app address), `FRONTEND_URL` (the same
      exact address, no broad wildcard).
- [ ] For custom domains: `VERCEL_API_TOKEN`, `VERCEL_PROJECT_ID`, `VERCEL_TEAM_ID`.
- [ ] Set `VITE_API_URL` for the admin app.
- [ ] Put the admin and API on subdomains of one domain (for example `admin.` and `api.`),
      so browsers do not block the sign-in cookie.
- [ ] In Google Cloud, add `https://<api address>/api/auth/callback/google` as a redirect URI.
- [ ] Add a CORS rule on the R2 bucket allowing `PUT` from the admin address.

## 3. Database

- [ ] Back up the production database if it already has data.
- [ ] From `backend/`: `DATABASE_URL='<production>' npm run db:migrate`. It applies the SQL migrations
      (0010 to 0024), then converts stored content to the current formats (recipes keep their originals in
      the `recipe_data_backup` table). Run it together with deploying the new code, not before.
- [ ] Create her account:
      `INSERT INTO tenant_metadata (admin_email) VALUES ('<her Google email>') RETURNING client_guid;`

## 4. Content (rehearse on a staging copy first)

- [ ] Sign in to the admin as her and press **Set up recipe blog**.
- [ ] Set language to Bulgarian and timezone to Europe/Sofia in Settings.
- [ ] Run the recipe import, **photo**, comment and tag scripts as described in
      `backend/scripts/migration/README.md`: dry run first, then `--apply`. The photo script has only
      been tested with fake data. Until it has run, photos load from the old site and vanish when it closes.
- [ ] Import the About and Contacts pages with `backend/scripts/import-wp-pages.mjs` (set `WP_API_BASE`;
      usage is at the top of the script).
- [ ] After the photo script, check that no page still loads pictures from the old address, including
      the newsletter picture and the category tiles.
- [ ] Open **Design** in the admin and check colours and fonts; check block sizes under a block's
      **Size and layout**. Publish the pages that are still drafts.
- [ ] Replace leftover sample content: the "about me" box on the recipe page, and any test categories.
- [ ] Check recipes whose titles are duplicated (their old links may not redirect).
- [ ] Rewrite the About and Contacts text and choose the home page content.
- [ ] Open `/contacts` and check the text. With no contact page of your own, a recipe blog shows
      a built-in one (heading and contact form only, with a minimal header and footer). To style
      it, create a page whose address is `contacts` and publish it.
- [ ] Set the site title and description in Settings. Until then, browser titles, link previews
      and RSS say "My Blog".

## 5. Check by hand before switching the domain

- [ ] Sign in, create a recipe with a Bulgarian title and photo, preview, publish, edit, unpublish.
- [ ] In the builder, change a style and a size, press **Save draft** and confirm the live site is unchanged,
      then **Publish** and confirm it changed.
- [ ] Find an old recipe with search and the status and category filters.
- [ ] Post a comment without an email (guest), approve it, reply, and check it shows only on that recipe.
- [ ] Edit your dashboard shortcuts, add a subcategory, and mark a comment as helpful.
- [ ] In a two-column page, check a long column uses the space under the short one (computer) and stacks normally (phone).
- [ ] Send the contact form and sign up to the newsletter; both appear in the admin.
- [ ] Check the site and admin on a real phone. So far they were only checked in a 360px
      browser emulation with sample data (no real sign-in, photos or on-screen keyboard),
      and dialogs and menus were not all opened.
- [ ] Open `/sitemap.xml`, `/robots.txt`, `/feed.xml`; run one recipe through Google's Rich Results Test.

## 6. Go live

- [ ] Add her domain in Settings and confirm it shows **verified** (unverified domains are not served).
- [ ] Lower the DNS TTL a day ahead, then point DNS at Vercel.
- [ ] Try several old WordPress links and confirm they redirect.
- [ ] Submit the sitemap in Google Search Console.
- [ ] Keep the WordPress site and an export of it until images and traffic are confirmed.

## 7. Operations and legal

- [ ] Turn on automatic database backups and test one restore.
- [ ] Add error monitoring and uptime alerts.
- [ ] Publish a privacy notice covering comments, contact messages and newsletter emails (GDPR),
      and add cookie consent if you add analytics.
- [ ] Decide who handles deletion requests.
- [ ] Review `npm audit` results in both apps.

## Known limits at launch

- Newsletter sign-ups are stored only. Sending needs an email service (export the CSV).
- Subscribers of the old blog are not imported.
- "Save and make live" on the Design screen is immediate; in the builder, changes go live on Publish.
- The recipe editor has no autosave.
- Photos served through a proxy such as `i0.wp.com`, or by relative address, are not moved by the photo script.
- No email notification for new comments or messages.
- Rate limits are per server instance.
- Auto-approval of "previously approved" commenters trusts an unverified email; guests without one always wait.
- The comment spam trap does not stop a bot that waits a few seconds before sending.
- Renaming a saved dropdown option clears it from entries that used it.
- Preview of a published recipe shows the last saved version.
