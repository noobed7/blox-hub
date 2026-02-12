CREATE TABLE "tenant_metadata" (
	"client_guid" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"admin_email" varchar(255) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"trial_end" timestamp,
	"status" varchar(20) DEFAULT 'active' NOT NULL,
	CONSTRAINT "tenant_metadata_admin_email_unique" UNIQUE("admin_email")
);
