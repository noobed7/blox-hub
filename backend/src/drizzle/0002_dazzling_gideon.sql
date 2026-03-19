ALTER TYPE "public"."post_status" RENAME TO "pages_status";--> statement-breakpoint
ALTER TABLE "posts" RENAME TO "pages";--> statement-breakpoint
ALTER TABLE "pages" DROP CONSTRAINT "posts_client_guid_tenant_metadata_client_guid_fk";
--> statement-breakpoint
DROP INDEX "posts_client_guid_idx";--> statement-breakpoint
DROP INDEX "posts_slug_tenant_unique_idx";--> statement-breakpoint
ALTER TABLE "media" ALTER COLUMN "metadata" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "pages" ADD COLUMN "description" varchar(1024);--> statement-breakpoint
ALTER TABLE "pages" ADD COLUMN "created_on" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "pages" ADD COLUMN "edited_on" timestamp;--> statement-breakpoint
ALTER TABLE "pages" ADD COLUMN "published_on" timestamp;--> statement-breakpoint
ALTER TABLE "pages" ADD CONSTRAINT "pages_client_guid_tenant_metadata_client_guid_fk" FOREIGN KEY ("client_guid") REFERENCES "public"."tenant_metadata"("client_guid") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pages_client_guid_idx" ON "pages" USING btree ("client_guid");--> statement-breakpoint
CREATE UNIQUE INDEX "pages_slug_tenant_unique_idx" ON "pages" USING btree ("client_guid","slug");