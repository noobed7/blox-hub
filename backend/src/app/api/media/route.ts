import { apiHandler } from "@/lib/api-middleware";
import { AuthedRouteContext } from "@/types/auth";
import { SaveMediaResponse, ListMediaResponse } from "@/types/media";
import { mediaService } from "@/services/mediaService";
import { BadRequestError } from "@/lib/errors";
import { NextRequest, NextResponse } from "next/server";
import { getRequestLogger } from "@/lib/logger";
import { z } from "zod";

const saveMediaSchema = z.object({
    objectKey: z.string().min(1),
    filename: z.string().min(1),
    alt: z.string().max(512).optional(),
    caption: z.string().max(2048).optional(),
});

export const GET = apiHandler(async (
    req: NextRequest,
    context: AuthedRouteContext
): Promise<NextResponse<ListMediaResponse>> => {
    const requestLogger = getRequestLogger(req, {
        endpoint: '/api/media',
        clientGuid: context.clientGuid,
    });

    requestLogger.info('Listing media');
    const mediaList = await mediaService.listMedia(context.clientGuid);

    return NextResponse.json(mediaList);
});

export const POST = apiHandler(async (
    req: NextRequest,
    context: AuthedRouteContext
): Promise<NextResponse<SaveMediaResponse>> => {

    const requestLogger = getRequestLogger(req, {
        endpoint: '/api/media',
        clientGuid: context.clientGuid,
    });

    const body = await req.json();
    const parseResult = saveMediaSchema.safeParse(body);

    if (!parseResult.success) {
        requestLogger.warn({ errors: parseResult.error.issues }, 'Validation failed');
        throw new BadRequestError('Invalid request body');
    }

    const { objectKey, filename, alt, caption } = parseResult.data;

    requestLogger.info({ objectKey, filename, alt, caption }, 'Saving media');

    const media = await mediaService.saveMedia({
        objectKey,
        clientGuid: context.clientGuid,
        filename,
        alt,
        caption,
    });

    return NextResponse.json(media, { status: 201 });
});
