import { toDomainResponse, toDomainResponseList } from "@/mappers/domainMappers";
import { domainRepository } from "@/repository/domainRepository";
import { CreateDomainInput } from "@/types/domain";
import { ConflictError, NotFoundError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { invalidateDomainCache } from "@/lib/domain-resolution-cache";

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

		if (created) {
			logger.info({ clientGuid, domain: data.domain, domainId: created.id }, "Domain created");
			return toDomainResponse(created);
		}

		throw new ConflictError("Domain already exists");
	},

	deleteDomain: async (id: string, clientGuid: string) => {
		const deleted = await domainRepository.delete(id, clientGuid);

		if (!deleted) {
			logger.warn({ clientGuid, domainId: id }, "Domain not found for tenant");
			throw new NotFoundError("Domain not found");
		}

		invalidateDomainCache(deleted.domain);
		logger.info({ clientGuid, domainId: id }, "Domain deleted");
	},
};
