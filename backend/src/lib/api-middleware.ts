import { NextRequest, NextResponse } from "next/server";
import { auth } from "./auth";
import { tenantService } from "../services/tenantService";
import { getRequestLogger } from "./logger";
import { handleError } from "./error-handler";
import type { BaseRouteContext, PublicHandler, AuthedHandler } from "@/types/auth";
import { ForbiddenError, UnauthorizedError } from "./errors";

type ApiHandlerOptions = {
    isPublic?: boolean;
};

// Overload signatures
export function apiHandler<TParams = Record<string, string>>(
    handler: PublicHandler<TParams>,
    options?: { isPublic: true }
): (req: NextRequest, context: BaseRouteContext<TParams>) => Promise<NextResponse>;

export function apiHandler<TParams = Record<string, string>>(
    handler: AuthedHandler<TParams>,
    options?: { isPublic?: false }
): (req: NextRequest, context: BaseRouteContext<TParams>) => Promise<NextResponse>;


export function apiHandler<TParams = Record<string, string>>(
    handler: PublicHandler<TParams> | AuthedHandler<TParams>,
    options?: ApiHandlerOptions
) {
    return async (req: NextRequest, context: BaseRouteContext<TParams>) => {
        const requestLogger = getRequestLogger(req);

        try {
            if (options?.isPublic) {
                return (handler as PublicHandler<TParams>)(req, context);
            }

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

            return (handler as AuthedHandler<TParams>)(req, {
                ...context,
                session,
                clientGuid: session.user.clientGuid,
            });
        } catch (err) {
            return handleError(err, requestLogger);
        }
    };
}
