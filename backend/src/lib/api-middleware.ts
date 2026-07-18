import { NextRequest, NextResponse } from "next/server";
import { auth } from "./auth";
import { tenantService } from "../services/tenantService";
import { getRequestLogger } from "./logger";
import { handleError } from "./error-handler";
import { withAdminCorsHeaders } from "./cors";
import type { BaseRouteContext, AuthedHandler } from "@/types/auth";
import { ForbiddenError, UnauthorizedError } from "./errors";

export function apiHandler<TParams = Record<string, string>>(
    handler: AuthedHandler<TParams>,
): (req: NextRequest, context: BaseRouteContext<TParams>) => Promise<NextResponse>;


export function apiHandler<TParams = Record<string, string>>(
    handler: AuthedHandler<TParams>,
) {
    return async (req: NextRequest, context: BaseRouteContext<TParams>) => {
        const requestLogger = getRequestLogger(req);
        const requestId = req.headers.get("x-request-id") as string;
        const requestOrigin = req.headers.get("origin");

        if (req.method === 'OPTIONS') {
            return withAdminCorsHeaders(new NextResponse(null, { status: 204 }), requestId, requestOrigin);
        }

        try {
            const session = await auth();

            if (!session?.user?.clientGuid) {
                requestLogger.warn("Unauthorized request");
                throw new UnauthorizedError();
            }

            if (!(await tenantService.hasValidTenantAccess(session))) {
                requestLogger.warn(
                    {
                        userId: session.user.id,
                        clientGuid: session.user.clientGuid,
                    },
                    "Tenant access denied"
                );
                throw new ForbiddenError("Invalid or missing tenant access");
            }

            const response = await handler(req, {
                ...context,
                session,
                clientGuid: session.user.clientGuid,
            });

            return withAdminCorsHeaders(response, requestId, requestOrigin);
        } catch (err) {
            const response = handleError(err, requestLogger);
            return withAdminCorsHeaders(response, requestId, requestOrigin);
        }
    };
}
