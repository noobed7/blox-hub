CREATE TABLE "subscribers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_guid" uuid NOT NULL,
	"email" varchar(254) NOT NULL,
	"language" varchar(10),
	"source" varchar(255),
	"created_on" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contact_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_guid" uuid NOT NULL,
	"name" varchar(255) NOT NULL,
	"email" varchar(254) NOT NULL,
	"subject" varchar(255) DEFAULT '' NOT NULL,
	"message" text NOT NULL,
	"is_read" boolean DEFAULT false NOT NULL,
	"created_on" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "subscribers" ADD CONSTRAINT "subscribers_client_guid_tenant_metadata_client_guid_fk" FOREIGN KEY ("client_guid") REFERENCES "public"."tenant_metadata"("client_guid") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_messages" ADD CONSTRAINT "contact_messages_client_guid_tenant_metadata_client_guid_fk" FOREIGN KEY ("client_guid") REFERENCES "public"."tenant_metadata"("client_guid") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "subscribers_client_guid_email_uq" ON "subscribers" USING btree ("client_guid","email");--> statement-breakpoint
CREATE INDEX "subscribers_client_guid_created_idx" ON "subscribers" USING btree ("client_guid","created_on");--> statement-breakpoint
CREATE INDEX "contact_messages_client_guid_created_idx" ON "contact_messages" USING btree ("client_guid","created_on");