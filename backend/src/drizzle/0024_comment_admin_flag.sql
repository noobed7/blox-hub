ALTER TABLE "comments" ADD COLUMN "is_admin" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Until now an admin reply was told apart by its empty email; guests leave it empty too.
UPDATE "comments" SET "is_admin" = true WHERE "parent_id" IS NOT NULL AND "email" = '' AND "author" = 'Admin';
