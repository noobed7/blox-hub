CREATE TYPE "public"."post_status" AS ENUM('draft', 'published');--> statement-breakpoint
CREATE TYPE "public"."tenant_status" AS ENUM('active', 'disabled');--> statement-breakpoint
CREATE TABLE "posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_guid" uuid NOT NULL,
	"slug" varchar(255) NOT NULL,
	"title" varchar(255) NOT NULL,
	"content" jsonb,
	"status" "post_status" DEFAULT 'draft' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "media" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_guid" uuid NOT NULL,
	"object_key" varchar(512) NOT NULL,
	"url" varchar(1024) NOT NULL,
	"metadata" jsonb
);
--> statement-breakpoint
ALTER TABLE "tenant_metadata" ALTER COLUMN "status" SET DEFAULT 'active'::"public"."tenant_status";--> statement-breakpoint
ALTER TABLE "tenant_metadata" ALTER COLUMN "status" SET DATA TYPE "public"."tenant_status" USING "status"::"public"."tenant_status";--> statement-breakpoint
ALTER TABLE "posts" ADD CONSTRAINT "posts_client_guid_tenant_metadata_client_guid_fk" FOREIGN KEY ("client_guid") REFERENCES "public"."tenant_metadata"("client_guid") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media" ADD CONSTRAINT "media_client_guid_tenant_metadata_client_guid_fk" FOREIGN KEY ("client_guid") REFERENCES "public"."tenant_metadata"("client_guid") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "posts_client_guid_idx" ON "posts" USING btree ("client_guid");--> statement-breakpoint
CREATE UNIQUE INDEX "posts_slug_tenant_unique_idx" ON "posts" USING btree ("client_guid","slug");--> statement-breakpoint
CREATE UNIQUE INDEX "media_object_key_idx" ON "media" USING btree ("object_key");