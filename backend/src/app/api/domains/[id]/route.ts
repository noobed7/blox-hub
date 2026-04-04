import { apiHandler } from "@/lib/api-middleware";
import { BadRequestError } from "@/lib/errors";
import { getRequestLogger } from "@/lib/logger";
import { domainService } from "@/services/domainService";
import { AuthedRouteContext } from "@/types/auth";
import { isUuid } from "@/utils/helpers";
import { NextRequest, NextResponse } from "next/server";

export const DELETE = apiHandler(async (
    req: NextRequest,
    { clientGuid, params }: AuthedRouteContext
): Promise<NextResponse> => {
    const { id } = await params;

    const requestLogger = getRequestLogger(req, {
        endpoint: `/api/domains/${id}`,
        clientGuid
    });

    if (!isUuid(id)) {
        throw new BadRequestError('Invalid domain ID');
    }

    requestLogger.info({ domainId: id }, 'Deleting domain');
    await domainService.deleteDomain(id, clientGuid);

    return new NextResponse(null, { status: 204 });
});
