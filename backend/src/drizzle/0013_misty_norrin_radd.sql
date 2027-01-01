CREATE TABLE "shared_blocks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_guid" uuid NOT NULL,
	"name" varchar(255) NOT NULL,
	"type" varchar(64) NOT NULL,
	"props" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "shared_blocks" ADD CONSTRAINT "shared_blocks_client_guid_tenant_metadata_client_guid_fk" FOREIGN KEY ("client_guid") REFERENCES "public"."tenant_metadata"("client_guid") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "shared_blocks_client_guid_idx" ON "shared_blocks" USING btree ("client_guid");