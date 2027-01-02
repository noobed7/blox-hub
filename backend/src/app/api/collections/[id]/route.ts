import { apiHandler } from "@/lib/api-middleware";
import { BadRequestError } from "@/lib/errors";
import { getRequestLogger } from "@/lib/logger";
import { collectionService } from "@/services/collectionService";
import { AuthedRouteContext } from "@/types/auth";
import { updateCollectionSchema } from "@/types/collection";
import { isUuid } from "@/utils/helpers";
import { NextRequest, NextResponse } from "next/server";

export const GET = apiHandler(async (
    req: NextRequest,
    { clientGuid, params }: AuthedRouteContext
): Promise<NextResponse> => {
    const { id } = await params;
    if (!isUuid(id)) {
        throw new BadRequestError("Invalid collection ID");
    }
    const requestLogger = getRequestLogger(req, { endpoint: `/api/collections/${id}`, clientGuid });
    requestLogger.info("Getting collection");
    const collection = await collectionService.getCollection(id, clientGuid);
    return NextResponse.json(collection);
});

export const PUT = apiHandler(async (
    req: NextRequest,
    { clientGuid, params }: AuthedRouteContext
): Promise<NextResponse> => {
    const { id } = await params;
    if (!isUuid(id)) {
        throw new BadRequestError("Invalid collection ID");
    }
    const requestLogger = getRequestLogger(req, { endpoint: `/api/collections/${id}`, clientGuid });

    const body = await req.json();
    const parseResult = updateCollectionSchema.safeParse(body);
    if (!parseResult.success) {
        requestLogger.warn({ errors: parseResult.error.issues }, "Validation failed");
        throw new BadRequestError("Invalid request body");
    }

    requestLogger.info("Updating collection");
    const collection = await collectionService.updateCollection(id, parseResult.data, clientGuid);
    return NextResponse.json(collection);
});

export const DELETE = apiHandler(async (
    req: NextRequest,
    { clientGuid, params }: AuthedRouteContext
): Promise<NextResponse> => {
    const { id } = await params;
    if (!isUuid(id)) {
        throw new BadRequestError("Invalid collection ID");
    }
    const requestLogger = getRequestLogger(req, { endpoint: `/api/collections/${id}`, clientGuid });
    requestLogger.info("Deleting collection");
    await collectionService.deleteCollection(id, clientGuid);
    return new NextResponse(null, { status: 204 });
});
