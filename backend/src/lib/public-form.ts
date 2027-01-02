import type { NextRequest } from "next/server";
import { BadRequestError, TooManyRequestsError } from "./errors";
import { isRateLimited } from "./rate-limit";

export const clientIp = (req: NextRequest): string =>
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

/** Per-IP and per-tenant throttling shared by the public form endpoints. */
export const enforceFormRateLimit = (
    req: NextRequest,
    scope: string,
    clientGuid: string,
    perIpPerMinute: number,
    perTenantPerHour: number
) => {
    if (
        isRateLimited(`${scope}:${clientGuid}:${clientIp(req)}`, perIpPerMinute, 60_000) ||
        isRateLimited(`${scope}:${clientGuid}`, perTenantPerHour, 3_600_000)
    ) {
        throw new TooManyRequestsError("Too many requests, try again shortly");
    }
};

export const readJsonBody = async (req: NextRequest): Promise<unknown> => {
    try {
        return await req.json();
    } catch {
        throw new BadRequestError("Invalid request body");
    }
};
