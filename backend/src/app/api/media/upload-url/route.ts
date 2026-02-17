import { apiHandler } from "@/lib/api-middleware";
import { AuthedRouteContext } from "@/types/auth";
import { GenerateUploadUrlResponse } from "@/types/media";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { mediaService } from "@/services/mediaService";
import { BadRequestError } from "@/lib/errors";
import { getRequestLogger } from "@/lib/logger";
import { MIME_TO_EXT } from "@/lib/media-constants";

const uploadRequestSchema = z.object({
    filename: z.string().min(1, "Filename is required"),
    contentType: z.string().regex(
        /^(image\/(png|jpeg|webp|gif)|video\/(mp4|webm|ogg|quicktime))$/,
        "Only PNG, JPEG, WebP, GIF images and MP4, WebM, OGG, MOV videos are allowed"
    ),
    size: z.number().int().positive().max(100 * 1024 * 1024, "File size must not exceed 100MB"),
});

export const POST = apiHandler(async (
    req: NextRequest,
    context: AuthedRouteContext
): Promise<NextResponse<GenerateUploadUrlResponse>> => {

    const requestLogger = getRequestLogger(req, {
        endpoint: '/api/media/upload-url',
        clientGuid: context.clientGuid,
    });

    const body = await req.json();
    const parseResult = uploadRequestSchema.safeParse(body);

    if (!parseResult.success) {
        requestLogger.warn({ errors: parseResult.error.issues }, 'Validation failed');
        throw new BadRequestError('Invalid request body');
    }
    const { filename, contentType, size } = parseResult.data;

    const ext = MIME_TO_EXT[contentType.toLowerCase()];
    if (!ext) {
        throw new BadRequestError("Unsupported content type");
    }

    requestLogger.info({ filename, contentType, size }, 'Generating upload URL');

    const { uploadUrl, objectKey } = await mediaService.createMediaUrl({
        clientGuid: context.clientGuid,
        contentType,
        ext,
        size
    });

    return NextResponse.json({
        uploadUrl,
        objectKey,
    });

});