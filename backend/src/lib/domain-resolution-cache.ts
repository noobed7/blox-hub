import { NextRequest } from "next/server";
import { domainRepository } from "@/repository/domainRepository";
import { logger } from "@/lib/logger";

type DomainCacheEntry = {
    clientGuid: string;
    expiresAt: number;
};

const DOMAIN_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const DOMAIN_CACHE_MAX_ENTRIES = 2000;
const domainCache = new Map<string, DomainCacheEntry>();

export const normalizeHost = (value: string): string => {
    const normalized = value.trim().toLowerCase();

    if (!normalized) {
        return "";
    }

    const [hostname, port] = normalized.split(":");

    //keep localhost port so local mappings like localhost:3000 work.
    if (hostname === "localhost" && port) {
        return `localhost:${port}`;
    }

    return hostname;
};

export const getRequestHost = (request: NextRequest): string => {
    // x-forwarded-host comes from Vercel and may contain multiple comma-separated values.
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const host = forwardedHost ?? request.headers.get("host") ?? "";

    return normalizeHost(host);
};

export const invalidateDomainCache = (domain: string): void => {
    domainCache.delete(domain.trim().toLowerCase());
};

const setDomainCacheEntry = (domain: string, entry: DomainCacheEntry): void => {
    if (!domainCache.has(domain) && domainCache.size >= DOMAIN_CACHE_MAX_ENTRIES) {
        const oldestDomain = domainCache.keys().next().value as string | undefined;
        if (oldestDomain) {
            domainCache.delete(oldestDomain);
        }
    }

    domainCache.set(domain, entry);
};

export const resolveClientGuidByDomain = async (
    domain: string,
    requestId: string,
    pathname: string
): Promise<string | null> => {
    const now = Date.now();
    const cached = domainCache.get(domain);

    if (cached && cached.expiresAt > now) {
        const cacheAgeMs = DOMAIN_CACHE_TTL_MS - (cached.expiresAt - now);
        logger.info(
            { requestId, domain, pathname, clientGuid: cached.clientGuid, cache: "hit", cacheAgeMs },
            "Domain resolution cache hit"
        );
        return cached.clientGuid;
    }

    if (cached) {
        domainCache.delete(domain);
    }

    logger.info({ requestId, domain, pathname, cache: "miss" }, "Domain resolution cache miss");

    const clientGuid = await domainRepository.getClientGuidByDomain(domain);

    if (!clientGuid) {
        return null;
    }

    setDomainCacheEntry(domain, {
        clientGuid,
        expiresAt: now + DOMAIN_CACHE_TTL_MS,
    });

    logger.info({ requestId, domain, pathname, clientGuid, cache: "refresh" }, "Domain resolved and cached");

    return clientGuid;
};
