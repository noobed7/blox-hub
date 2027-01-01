import { toDomainResponse, toDomainResponseList } from "@/mappers/domainMappers";
import { domainRepository } from "@/repository/domainRepository";
import { CreateDomainInput } from "@/types/domain";
import { ConflictError, NotFoundError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { invalidateDomainCache } from "@/lib/domain-resolution-cache";
import { vercelClient, VercelApiError } from "@/lib/vercel";
import { DOMAIN_STATUS } from "@/db/schema/tenantDomains";

/** Best-effort provisioning of a domain on the Vercel public-site project. */
const provisionOnVercel = async (id: string, domain: string, clientGuid: string) => {
    if (!vercelClient.isConfigured() || domain === "localhost" || domain.startsWith("localhost:")) {
        return;
    }

    try {
        const result = await vercelClient.addDomain(domain);
        await domainRepository.update(id, clientGuid, {
            status: result.verified ? DOMAIN_STATUS.VERIFIED : DOMAIN_STATUS.PENDING,
            verification: result.verification ?? null,
            verifiedAt: result.verified ? new Date() : null,
        });
    } catch (err) {
        // Don't fail the whole request if Vercel provisioning hiccups; the domain
        // is stored and can be (re)verified from the UI.
        const message = err instanceof VercelApiError ? err.message : "unknown error";
        logger.warn({ clientGuid, domain, message }, "Vercel domain provisioning failed");
    }
};

export const domainService = {
    listDomains: async (clientGuid: string) => {
        const domains = await domainRepository.list(clientGuid);

        logger.info({ clientGuid, count: domains.length }, "Domains listed");
        return toDomainResponseList(domains);
    },

    createDomain: async (data: CreateDomainInput, clientGuid: string) => {
        const existing = await domainRepository.getByDomain(data.domain);

        if (existing) {
            if (existing.clientGuid !== clientGuid) {
                logger.warn({ clientGuid, domain: data.domain }, "Domain already belongs to another tenant");
                throw new ConflictError("Domain already exists");
            }

            logger.info(
                { clientGuid, domain: data.domain, domainId: existing.id },
                "Domain already exists for tenant, returning existing record"
            );
            return toDomainResponse(existing);
        }

        const created = await domainRepository.create({
            clientGuid,
            domain: data.domain,
            isPrimary: data.isPrimary,
        });

        if (!created) {
            throw new ConflictError("Domain already exists");
        }

        await provisionOnVercel(created.id, created.domain, clientGuid);

        const fresh = await domainRepository.getById(created.id, clientGuid);
        logger.info({ clientGuid, domain: data.domain, domainId: created.id }, "Domain created");
        return toDomainResponse(fresh ?? created);
    },

    verifyDomain: async (id: string, clientGuid: string) => {
        const domain = await domainRepository.getById(id, clientGuid);

        if (!domain) {
            logger.warn({ clientGuid, domainId: id }, "Domain not found for verification");
            throw new NotFoundError("Domain not found");
        }

        if (!vercelClient.isConfigured()) {
            logger.info({ clientGuid, domainId: id }, "Vercel not configured; returning current status");
            return toDomainResponse(domain);
        }

        const result = await vercelClient.verifyDomain(domain.domain);
        const updated = await domainRepository.update(id, clientGuid, {
            status: result.verified ? DOMAIN_STATUS.VERIFIED : DOMAIN_STATUS.PENDING,
            verification: result.verification ?? null,
            verifiedAt: result.verified ? new Date() : null,
        });

        invalidateDomainCache(domain.domain);
        logger.info({ clientGuid, domainId: id, verified: result.verified }, "Domain verification checked");
        return toDomainResponse(updated ?? domain);
    },

    deleteDomain: async (id: string, clientGuid: string) => {
        const deleted = await domainRepository.delete(id, clientGuid);

        if (!deleted) {
            logger.warn({ clientGuid, domainId: id }, "Domain not found for tenant");
            throw new NotFoundError("Domain not found");
        }

        if (vercelClient.isConfigured()) {
            try {
                await vercelClient.removeDomain(deleted.domain);
            } catch (err) {
                const message = err instanceof VercelApiError ? err.message : "unknown error";
                logger.warn({ clientGuid, domain: deleted.domain, message }, "Vercel domain removal failed");
            }
        }

        invalidateDomainCache(deleted.domain);
        logger.info({ clientGuid, domainId: id }, "Domain deleted");
    },
};
