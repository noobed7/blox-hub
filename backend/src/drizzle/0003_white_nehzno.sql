DROP INDEX "pages_slug_tenant_unique_idx";--> statement-breakpoint
CREATE UNIQUE INDEX "pages_slug_status_tenant_unique_idx" ON "pages" USING btree ("client_guid","slug","status");