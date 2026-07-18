import { apiHandler } from "@/lib/api-middleware";
import { BadRequestError } from "@/lib/errors";
import { getRequestLogger } from "@/lib/logger";
import { domainService } from "@/services/domainService";
import { AuthedRouteContext } from "@/types/auth";
import { isUuid } from "@/utils/helpers";
import { NextRequest, NextResponse } from "next/server";

export const POST = apiHandler(async (
    req: NextRequest,
    { clientGuid, params }: AuthedRouteContext
): Promise<NextResponse> => {
    const { id } = await params;

    const requestLogger = getRequestLogger(req, {
        endpoint: `/api/domains/${id}/verify`,
        clientGuid
    });

    if (!isUuid(id)) {
        throw new BadRequestError('Invalid domain ID');
    }

    requestLogger.info({ domainId: id }, 'Verifying domain');
    const domain = await domainService.verifyDomain(id, clientGuid);

    return NextResponse.json(domain);
});
