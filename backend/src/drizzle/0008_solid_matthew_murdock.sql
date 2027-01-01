CREATE TYPE "public"."domain_status" AS ENUM('pending', 'verified');--> statement-breakpoint
ALTER TABLE "tenant_domains" ADD COLUMN "status" "domain_status" DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "tenant_domains" ADD COLUMN "verification" jsonb;--> statement-breakpoint
ALTER TABLE "tenant_domains" ADD COLUMN "verified_at" timestamp;