CREATE TABLE "settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_guid" uuid NOT NULL,
	"site_title" varchar(255) DEFAULT 'My Blog' NOT NULL,
	"tagline" varchar(255) DEFAULT 'Just another blog' NOT NULL,
	"site_icon" varchar(512),
	"language" varchar(10) DEFAULT 'en' NOT NULL,
	"date_format" varchar(64) DEFAULT 'MMMM d, yyyy' NOT NULL,
	"time_format" varchar(64) DEFAULT 'HH:mm' NOT NULL,
	"timezone" varchar(64) DEFAULT 'UTC' NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"posts_per_page" integer DEFAULT 10 NOT NULL,
	"email_on_comment" boolean DEFAULT true NOT NULL,
	"email_on_spam" boolean DEFAULT true NOT NULL,
	"email_on_like" boolean DEFAULT false NOT NULL,
	"require_approval" boolean DEFAULT false NOT NULL,
	"require_previous_approval" boolean DEFAULT true NOT NULL,
	"facebook_url" varchar(512),
	"instagram_url" varchar(512),
	"twitter_url" varchar(512),
	"youtube_url" varchar(512),
	"meta_description" varchar(1024),
	"keywords" varchar(512)
);
--> statement-breakpoint
ALTER TABLE "settings" ADD CONSTRAINT "settings_client_guid_tenant_metadata_client_guid_fk" FOREIGN KEY ("client_guid") REFERENCES "public"."tenant_metadata"("client_guid") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "settings_client_guid_unique_idx" ON "settings" USING btree ("client_guid");