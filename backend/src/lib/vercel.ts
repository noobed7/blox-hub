import { env } from "./config";
import { logger } from "./logger";
import type { DomainVerificationRecord } from "@/db/schema/tenantDomains";

/*
 * Thin client over the Vercel Domains API used to attach/detach tenant custom
 * domains to the public-site project and check their verification status.
 *
 * When the VERCEL_* env vars are not set the client is "disabled": domains are
 * still stored and resolved from the DB, but no external provisioning happens
 * (useful for local dev and manual-DNS setups).
 */

const API_BASE = "https://api.vercel.com";

export const isVercelConfigured = (): boolean =>
    Boolean(env.VERCEL_API_TOKEN && env.VERCEL_PROJECT_ID);

const teamQuery = (): string => (env.VERCEL_TEAM_ID ? `?teamId=${env.VERCEL_TEAM_ID}` : "");

const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
    const res = await fetch(`${API_BASE}${path}`, {
        ...init,
        headers: {
            Authorization: `Bearer ${env.VERCEL_API_TOKEN}`,
            "Content-Type": "application/json",
            ...(init?.headers ?? {}),
        },
    });

    const text = await res.text();
    const body = text ? JSON.parse(text) : {};

    if (!res.ok) {
        const message = body?.error?.message || `Vercel API error (${res.status})`;
        logger.warn({ path, status: res.status, message }, "Vercel API request failed");
        throw new VercelApiError(message, res.status, body?.error?.code);
    }

    return body as T;
};

export class VercelApiError extends Error {
    status: number;
    code?: string;
    constructor(message: string, status: number, code?: string) {
        super(message);
        this.name = "VercelApiError";
        this.status = status;
        this.code = code;
    }
}

type VercelDomainResponse = {
    name: string;
    verified: boolean;
    verification?: DomainVerificationRecord[];
};

export const vercelClient = {
    isConfigured: isVercelConfigured,

    /** Attach a domain to the public-site project. Idempotent-ish: an existing
     *  domain returns its current verification state. */
    addDomain: async (domain: string): Promise<VercelDomainResponse> => {
        return request<VercelDomainResponse>(
            `/v10/projects/${env.VERCEL_PROJECT_ID}/domains${teamQuery()}`,
            { method: "POST", body: JSON.stringify({ name: domain }) }
        );
    },

    removeDomain: async (domain: string): Promise<void> => {
        try {
            await request<unknown>(
                `/v9/projects/${env.VERCEL_PROJECT_ID}/domains/${domain}${teamQuery()}`,
                { method: "DELETE" }
            );
        } catch (err) {
            // A missing domain on Vercel should not block deleting our record.
            if (err instanceof VercelApiError && err.status === 404) return;
            throw err;
        }
    },

    /** Trigger/refresh verification and return the current state + challenges. */
    verifyDomain: async (domain: string): Promise<VercelDomainResponse> => {
        return request<VercelDomainResponse>(
            `/v9/projects/${env.VERCEL_PROJECT_ID}/domains/${domain}/verify${teamQuery()}`,
            { method: "POST" }
        );
    },

    getDomain: async (domain: string): Promise<VercelDomainResponse> => {
        return request<VercelDomainResponse>(
            `/v9/projects/${env.VERCEL_PROJECT_ID}/domains/${domain}${teamQuery()}`
        );
    },
};
