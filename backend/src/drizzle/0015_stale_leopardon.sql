CREATE TABLE "likes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_guid" uuid NOT NULL,
	"entry_id" uuid,
	"page_id" uuid,
	"voter" varchar(64) NOT NULL,
	"created_on" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "comments" ADD COLUMN "website" varchar(255);--> statement-breakpoint
ALTER TABLE "likes" ADD CONSTRAINT "likes_client_guid_tenant_metadata_client_guid_fk" FOREIGN KEY ("client_guid") REFERENCES "public"."tenant_metadata"("client_guid") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "likes" ADD CONSTRAINT "likes_entry_id_collection_entries_id_fk" FOREIGN KEY ("entry_id") REFERENCES "public"."collection_entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "likes" ADD CONSTRAINT "likes_page_id_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "likes_entry_voter_uq" ON "likes" USING btree ("client_guid","entry_id","voter") WHERE "likes"."entry_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "likes_page_voter_uq" ON "likes" USING btree ("client_guid","page_id","voter") WHERE "likes"."entry_id" is null;--> statement-breakpoint
CREATE INDEX "likes_entry_id_idx" ON "likes" USING btree ("entry_id");--> statement-breakpoint
CREATE INDEX "likes_page_id_idx" ON "likes" USING btree ("page_id");