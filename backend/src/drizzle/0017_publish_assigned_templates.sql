-- The public site now renders only the published version of a collection
-- template. Templates that were assigned but never published were being shown
-- from their draft: publish that draft once, so sites keep their current look.
INSERT INTO "pages" ("client_guid", "slug", "title", "description", "content", "theme", "status", "edited_on", "published_on", "category")
SELECT p."client_guid", p."slug", p."title", p."description", p."content", p."theme", 'published', p."edited_on", now(), p."category"
FROM "pages" p
WHERE p."status" = 'draft'
  AND EXISTS (
    SELECT 1 FROM "collections" c
    WHERE c."client_guid" = p."client_guid"
      AND (c."single_template_page_id" = p."id" OR c."archive_template_page_id" = p."id")
  )
ON CONFLICT ("client_guid", "slug", "status") DO NOTHING;
