# Parity with healthywithdeni.com

Inventory taken 2027-01-01 at 390px width. Status: TODO, FIXED (code and test), VERIFIED (seen on the running site).
The work is done when an independent audit finds no new row and every row is VERIFIED or has an owner decision.

| # | Page | Real blog | Gap here | Round | Status |
|---|------|-----------|----------|-------|--------|
| 1 | Recipe | "Written by <author> · date" | Author switched off in the layout; name is a hard-coded default, not a setting | 1 | VERIFIED (set Author name in Settings; shows the site title until then) |
| 2 | Recipe | All categories, comma separated, linked | Only the first category | 1 | VERIFIED |
| 3 | Recipe | Large cover photo first, then categories, title, meta | Order differs | 1 | VERIFIED |
| 4 | Recipe | Share on X and Facebook | Missing | 1 | VERIFIED |
| 5 | Recipe | Photos between intro, ingredients and method | Converted photos move to the end | 1 | VERIFIED |
| 6 | Recipe, posts | Links in text are clickable | Shown as plain address in brackets | 1 | FIXED (code and tests; no imported recipe has a link today, so not seen live) |
| 7 | Recipe | Tags (e.g. lowcarb), tag pages | Tags not imported or shown | 1 | FIXED (search matches tags, tag links go to /search?q=tag; run scripts/migration/add-tags.mjs to fill tags on imported recipes) |
| 8 | Search | Results page `/?s=word` with cards and paging | Dropdown only; old search addresses ignored | 1 | VERIFIED |
| 9 | Not found | Styled page with search | Framework default | 1 | VERIFIED |
| 10 | Old addresses | `/author/x/`, `/tag/x/`, `/2025/12/` | Not redirected | 1 | VERIFIED (tag address depends on row 7) |
| 11 | Category | Heading with category name; cards show excerpt, author, date | To check | 1 | VERIFIED (byline on cards of /recipes and /recipes/category/deserti) |
| 12 | Recipe | "Like" button with count | Missing | 2 | FIXED (like-button block, /api/public/likes; run db:migrate; needs a browser check) |
| 13 | Home | Announcement bar, header, hero with search, category photo tiles, category chips, post cards with "View recipe", numbered paging, popular list, about box, subscribe box, footer icons | Compare element by element | 2 | TODO |
| 14 | About, Contacts | Cover photo and full text (with privacy notes); form with name, email, message | Compare; page text not imported | 2 | TODO |
| 15 | `/recipes/` | A "my mission" text page, not a recipe list | Ours lists recipes; the mission text would be lost | 2 | TODO |
| 16 | All | Header, mobile menu, fonts, colours, footer | Compare at phone width | 2 | TODO |
| 17 | Comments | Name, email, optional website; replies | Compare, incl. imported threads | 2 | FIXED (website field, replies, imported replies and websites; run db:migrate, re-run import-comments.mjs --apply; needs a browser check) |
