CREATE TYPE "public"."entry_status" AS ENUM('draft', 'published');--> statement-breakpoint
CREATE TABLE "collections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_guid" uuid NOT NULL,
	"name" varchar(255) NOT NULL,
	"name_plural" varchar(255) NOT NULL,
	"slug" varchar(255) NOT NULL,
	"base_path" varchar(255) NOT NULL,
	"category_base_path" varchar(255) DEFAULT 'category' NOT NULL,
	"has_categories" boolean DEFAULT true NOT NULL,
	"fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"single_template_page_id" uuid,
	"archive_template_page_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "collection_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_guid" uuid NOT NULL,
	"collection_id" uuid NOT NULL,
	"slug" varchar(255) NOT NULL,
	"title" varchar(255) NOT NULL,
	"excerpt" varchar(1024),
	"status" "entry_status" DEFAULT 'draft' NOT NULL,
	"data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"published_on" timestamp,
	"created_on" timestamp DEFAULT now() NOT NULL,
	"edited_on" timestamp
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_guid" uuid NOT NULL,
	"collection_id" uuid,
	"name" varchar(255) NOT NULL,
	"slug" varchar(255) NOT NULL,
	"description" varchar(1024),
	"image" varchar(1024),
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "entry_categories" (
	"entry_id" uuid NOT NULL,
	"category_id" uuid NOT NULL,
	"client_guid" uuid NOT NULL,
	CONSTRAINT "entry_categories_entry_id_category_id_pk" PRIMARY KEY("entry_id","category_id")
);
--> statement-breakpoint
ALTER TABLE "collections" ADD CONSTRAINT "collections_client_guid_tenant_metadata_client_guid_fk" FOREIGN KEY ("client_guid") REFERENCES "public"."tenant_metadata"("client_guid") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "collections" ADD CONSTRAINT "collections_single_template_page_id_pages_id_fk" FOREIGN KEY ("single_template_page_id") REFERENCES "public"."pages"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "collections" ADD CONSTRAINT "collections_archive_template_page_id_pages_id_fk" FOREIGN KEY ("archive_template_page_id") REFERENCES "public"."pages"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "collection_entries" ADD CONSTRAINT "collection_entries_client_guid_tenant_metadata_client_guid_fk" FOREIGN KEY ("client_guid") REFERENCES "public"."tenant_metadata"("client_guid") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "collection_entries" ADD CONSTRAINT "collection_entries_collection_id_collections_id_fk" FOREIGN KEY ("collection_id") REFERENCES "public"."collections"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_client_guid_tenant_metadata_client_guid_fk" FOREIGN KEY ("client_guid") REFERENCES "public"."tenant_metadata"("client_guid") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_collection_id_collections_id_fk" FOREIGN KEY ("collection_id") REFERENCES "public"."collections"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entry_categories" ADD CONSTRAINT "entry_categories_entry_id_collection_entries_id_fk" FOREIGN KEY ("entry_id") REFERENCES "public"."collection_entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entry_categories" ADD CONSTRAINT "entry_categories_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entry_categories" ADD CONSTRAINT "entry_categories_client_guid_tenant_metadata_client_guid_fk" FOREIGN KEY ("client_guid") REFERENCES "public"."tenant_metadata"("client_guid") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "collections_slug_tenant_unique_idx" ON "collections" USING btree ("client_guid","slug");--> statement-breakpoint
CREATE UNIQUE INDEX "collections_base_path_tenant_unique_idx" ON "collections" USING btree ("client_guid","base_path");--> statement-breakpoint
CREATE INDEX "collection_entries_client_guid_idx" ON "collection_entries" USING btree ("client_guid");--> statement-breakpoint
CREATE INDEX "collection_entries_collection_status_idx" ON "collection_entries" USING btree ("collection_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "collection_entries_slug_unique_idx" ON "collection_entries" USING btree ("client_guid","collection_id","slug");--> statement-breakpoint
CREATE INDEX "categories_client_guid_idx" ON "categories" USING btree ("client_guid");--> statement-breakpoint
CREATE UNIQUE INDEX "categories_slug_unique_idx" ON "categories" USING btree ("client_guid","collection_id","slug");--> statement-breakpoint
CREATE INDEX "entry_categories_category_idx" ON "entry_categories" USING btree ("category_id");