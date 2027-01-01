import { apiHandler } from "@/lib/api-middleware";
import { AuthedRouteContext } from "@/types/auth";
import { DeleteMediaResponse, SaveMediaResponse } from "@/types/media";
import { mediaService } from "@/services/mediaService";
import { BadRequestError } from "@/lib/errors";
import { NextRequest, NextResponse } from "next/server";
import { getRequestLogger } from "@/lib/logger";
import { isUuid } from "@/utils/helpers";
import { z } from "zod";

type RouteParams = {
    id: string
}

const updateMediaSchema = z.object({
    alt: z.string().max(512).optional(),
    caption: z.string().max(2048).optional(),
});

export const PUT = apiHandler(async (
    req: NextRequest,
    { params, clientGuid }: AuthedRouteContext<RouteParams>
): Promise<NextResponse<SaveMediaResponse>> => {
    const { id } = await params;

    const requestLogger = getRequestLogger(req, {
        endpoint: `/api/media/${id}`,
        clientGuid: clientGuid,
    });

    if (!isUuid(id)) {
        requestLogger.warn({ id }, 'Invalid media Id');
        throw new BadRequestError('Media ID must be a valid UUID');
    }

    const body = await req.json();
    const parseResult = updateMediaSchema.safeParse(body);

    if (!parseResult.success) {
        requestLogger.warn({ errors: parseResult.error.issues }, 'Validation failed');
        throw new BadRequestError('Invalid request body');
    }

    const { alt, caption } = parseResult.data;

    requestLogger.info({ mediaId: id, alt, caption }, 'Updating media metadata');

    const media = await mediaService.updateMediaMetadata({
        id,
        clientGuid,
        alt,
        caption,
    });

    return NextResponse.json(media);
});

export const DELETE = apiHandler(async (
    req: NextRequest,
    { params, clientGuid }: AuthedRouteContext<RouteParams>
): Promise<NextResponse<DeleteMediaResponse>> => {
    //await needed for Nextjs 15+
    const { id } = await params;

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
