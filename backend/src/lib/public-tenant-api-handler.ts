import { NextRequest, NextResponse } from "next/server";
import type { BaseRouteContext, PublicTenantHandler } from "@/types/auth";
import { handleError } from "./error-handler";
import { getRequestLogger, logger } from "./logger";
import { withPublicTenantCorsHeaders, withRequestIdHeader } from "./cors";
import {
    getRequestHost,
    normalizeHost,
    resolveClientGuidByDomain,
} from "./domain-resolution-cache";

const resolveAllowedOrigin = async (
    originHeader: string | null,
    requestHost: string,
    requestClientGuid: string,
    requestId: string,
    pathname: string
): Promise<string | null> => {
    if (!originHeader) {
        return null;
    }

    let originHost = "";
    try {
        originHost = normalizeHost(new URL(originHeader).host);
    } catch {
        logger.warn({ requestId, originHeader, pathname }, "Invalid origin header");
        return null;
    }

    if (!originHost) {
        logger.warn({ requestId, originHeader, pathname }, "Invalid origin header");
        return null;
    }

    if (originHost === requestHost) {
        return originHeader;
    }

    const originClientGuid = await resolveClientGuidByDomain(originHost, requestId, pathname);
    if (originClientGuid !== requestClientGuid) {
        logger.warn(
            { requestId, origin: originHeader, originHost, pathname, cache: "cors-deny" },
            "Origin does not belong to request tenant"
        );
        return null;
    }

    return originHeader;
};

export function publicTenantApiHandler<TParams = Record<string, string>>(
    handler: PublicTenantHandler<TParams>
): (req: NextRequest, context: BaseRouteContext<TParams>) => Promise<NextResponse> {
    return async (req: NextRequest, context: BaseRouteContext<TParams>) => {
        const requestId = req.headers.get("x-request-id") as string;
        const requestLogger = getRequestLogger(req, { requestId });

        try {
            const pathname = new URL(req.url).pathname;
            const host = getRequestHost(req);
            const clientGuid = await resolveClientGuidByDomain(host, requestId, pathname);

            if (!clientGuid) {
                requestLogger.warn({ host, pathname }, "Unknown domain for public route");
                return withPublicTenantCorsHeaders(
                    NextResponse.json({ error: "Site not found" }, { status: 404 }),
                    requestId
                );
            }

            const origin = req.headers.get("origin");
            const allowedOrigin = await resolveAllowedOrigin(origin, host, clientGuid, requestId, pathname);

            if (req.method === "OPTIONS") {
                if (origin && !allowedOrigin) {
                    return withRequestIdHeader(new NextResponse(null, { status: 403 }), requestId);
                }
                return withPublicTenantCorsHeaders(
                    new NextResponse(null, { status: 204 }),
                    requestId,
                    allowedOrigin ?? undefined
                );
            }

            const response = await handler(req, {
                ...context,
                clientGuid,
            });

            return withPublicTenantCorsHeaders(
                response,
                requestId,
                allowedOrigin ?? undefined
            );
        } catch (err) {
            const response = handleError(err, requestLogger);
            return withPublicTenantCorsHeaders(response, requestId);
        }
    };
}

/**
 * CORS preflight (OPTIONS) responder for public routes. Reuses the wrapper so
 * the tenant-aware origin validation is applied to preflight requests too.
 */
export const publicTenantCorsPreflight = publicTenantApiHandler(
    async () => new NextResponse(null, { status: 204 })
);
