CREATE TYPE "public"."comment_status" AS ENUM('approved', 'pending', 'spam');--> statement-breakpoint
CREATE TABLE "comments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_guid" uuid NOT NULL,
	"page_id" uuid NOT NULL,
	"author" varchar(255) NOT NULL,
	"email" varchar(255) NOT NULL,
	"content" text NOT NULL,
	"status" "comment_status" DEFAULT 'pending' NOT NULL,
	"parent_id" uuid,
	"created_on" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "comments" ADD CONSTRAINT "comments_client_guid_tenant_metadata_client_guid_fk" FOREIGN KEY ("client_guid") REFERENCES "public"."tenant_metadata"("client_guid") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comments" ADD CONSTRAINT "comments_page_id_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."pages"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "comments_client_guid_idx" ON "comments" USING btree ("client_guid");--> statement-breakpoint
CREATE INDEX "comments_page_id_idx" ON "comments" USING btree ("page_id");--> statement-breakpoint
CREATE INDEX "comments_parent_id_idx" ON "comments" USING btree ("parent_id");--> statement-breakpoint
CREATE INDEX "comments_status_idx" ON "comments" USING btree ("status");