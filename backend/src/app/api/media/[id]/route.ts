import { apiHandler } from "@/lib/api-middleware";
import { AuthedRouteContext } from "@/types/auth";
import { DeleteMediaResponse } from "@/types/media";
import { mediaService } from "@/services/mediaService";
import { BadRequestError } from "@/lib/errors";
import { NextRequest, NextResponse } from "next/server";
import { getRequestLogger } from "@/lib/logger";

type RouteParams = {
    id: string
}

export const DELETE = apiHandler(async (
    req: NextRequest,
    { params, clientGuid }: AuthedRouteContext<RouteParams>
): Promise<NextResponse<DeleteMediaResponse>> => {
    //await needed for Nextjs 15+
    const { id } = await params;

    if (!id) {
        throw new BadRequestError("Missing media id");
    }

    const requestLogger = getRequestLogger(req, {
        endpoint: `/api/media/${id}`,
        clientGuid: clientGuid,
    });

    requestLogger.info({ mediaId: id }, 'Deleting media');

    await mediaService.deleteMedia(id, clientGuid);

    return NextResponse.json({
        message: "Media deleted successfully"
    });
});
