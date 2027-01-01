import { cache } from "react";
import { headers } from "next/headers";
import { normalizeHost, resolveClientGuidByDomain } from "./domain-resolution-cache";
import { pageRepository } from "@/repository/pageRepository";
import { sharedBlockService } from "@/services/sharedBlockService";
import { settingsService } from "@/services/settingsService";

/**
 * Request-scoped loaders for the public site. `cache()` dedupes work between
 * generateMetadata and the page render within a single request.
 */

export const resolveHostClient = cache(async () => {
    const h = await headers();
    const forwarded = h.get("x-forwarded-host")?.split(",")[0]?.trim();
    const host = normalizeHost(forwarded ?? h.get("host") ?? "");
    const clientGuid = await resolveClientGuidByDomain(host, "public-render", "/");
    return { host, clientGuid };
});

export const loadPage = cache(async (slug: string) => {
    const { clientGuid } = await resolveHostClient();
    if (!clientGuid) return null;
    const page = await pageRepository.getPublicBySlug(slug, clientGuid);
    if (!page) return null;
    // Linked shared blocks are swapped for their current version (one query, tenant-scoped).
    return { ...page, content: await sharedBlockService.resolveContent(page.content, clientGuid) };
});

export const loadSettings = cache(async () => {
    const { clientGuid } = await resolveHostClient();
    if (!clientGuid) return null;
    return settingsService.getPublicSettings(clientGuid);
});
