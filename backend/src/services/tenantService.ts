import { tenantRepository } from "@/repository/tenantRepository";
import { logger } from "@/lib/logger";
import { Session } from "next-auth";

export const tenantService = {
    validateTenantAccess: async (email: string): Promise<{
        isValid: boolean;
        clientGuid?: string
    }> => {
        try {
            const tenant = await tenantRepository.getByEmail(email);
            const isInactive = tenant?.status !== "active";
            const isTrialExpired = Boolean(tenant?.trialEnd && new Date(tenant.trialEnd) < new Date());

            if (
                !tenant
                || isInactive
                || isTrialExpired
            ) {
                const reason = !tenant
                    ? "not_found"
                    : isInactive
                        ? "inactive"
                        : "trial_expired";
                logger.warn({ email, reason }, "Tenant access denied");
                return { isValid: false };
            }

            logger.info({ email, clientGuid: tenant.clientGuid }, "Tenant access granted");
            return {
                isValid: true,
                clientGuid: tenant.clientGuid
            };
        } catch (err) {
            logger.error({ err }, "Database error in validateTenantAccess");
            throw err;
        }
    },
    hasValidTenantAccess: async (session: Session): Promise<boolean> => {
        const email = session.user?.email ?? "";
        const { isValid } = await tenantService.validateTenantAccess(email);
        return isValid;
    }
};