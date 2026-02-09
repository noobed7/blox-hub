import { NextRequest, NextResponse } from "next/server";
import { auth } from "./auth";
import { tenantService } from "../services/tenantService";
import { getRequestLogger } from "./logger";
import type { AuthedRouteContext, BaseRouteContext } from "@/types/auth";
import type { Session } from "next-auth";

type AuthedHandler = (
    req: NextRequest,
    context: AuthedRouteContext
) => Promise<NextResponse>;

const unauthorizedResponse = () =>
    NextResponse.json(
        { error: "Unauthorized: Invalid or missing tenant access." },
        { status: 403 }
    );

const hasValidTenantAccess = async (session: Session) => {
    const email = session.user?.email ?? "";
    const { isValid } = await tenantService.validateTenantAccess(email);
    return Boolean(isValid);
};

export const withAuth = (handler: AuthedHandler) => {
    return async (req: NextRequest, context: BaseRouteContext) => {
        const requestLogger = getRequestLogger(req);

        try {
            const session = await auth();

            if (!session?.user?.clientGuid) {
                requestLogger.warn("Unauthorized request");
                return unauthorizedResponse();
            }

            if (!(await hasValidTenantAccess(session))) {
                requestLogger.warn(
                    {
                        userId: session.user.id,
                        clientGuid: session.user.clientGuid,
                    },
                    "Tenant access denied"
                );
                return unauthorizedResponse();
            }

            requestLogger.info(
                {
                    userId: session.user.id,
                    clientGuid: session.user.clientGuid,
                },
                "Authenticated request"
            );

            return handler(req, {
                ...context,
                session,
                clientGuid: session.user.clientGuid,
            });
        } catch (err) {
            requestLogger.error({ err }, "Auth middleware error");
            throw err;
        }
    };
};