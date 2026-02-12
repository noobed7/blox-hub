import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/lib/api-middleware";
import { MeResponse } from "@/types/me";
import type { AuthedRouteContext } from "@/types/auth";
import { getRequestLogger } from "@/lib/logger";


export const GET = withAuth(async (
    req: NextRequest,
    context: AuthedRouteContext
): Promise<NextResponse<MeResponse>> => {
    const requestLogger = getRequestLogger(req, {
        userId: context.session.user.id,
        clientGuid: context.clientGuid,
    });
    requestLogger.info("Me request served");

    return NextResponse.json({
        user: {
            id: context.session.user.id,
            name: context.session.user.name,
            email: context.session.user.email,
            image: context.session.user.image,
        },
        tenant: {
            id: context.clientGuid,
        }
    } as MeResponse);
})
