import { apiHandler } from "@/lib/api-middleware";
import { BadRequestError } from "@/lib/errors";
import { getRequestLogger } from "@/lib/logger";
import { collectionService } from "@/services/collectionService";
import { AuthedRouteContext } from "@/types/auth";
import { createCollectionSchema } from "@/types/collection";
import { NextRequest, NextResponse } from "next/server";

export const GET = apiHandler(async (
    req: NextRequest,
    { clientGuid }: AuthedRouteContext
): Promise<NextResponse> => {
    const requestLogger = getRequestLogger(req, { endpoint: "/api/collections", clientGuid });
    requestLogger.info("Listing collections");
    const collections = await collectionService.listCollections(clientGuid);
    return NextResponse.json(collections);
});

export const POST = apiHandler(async (
    req: NextRequest,
    { clientGuid }: AuthedRouteContext
): Promise<NextResponse> => {
    const requestLogger = getRequestLogger(req, { endpoint: "/api/collections", clientGuid });

    const body = await req.json();
    const parseResult = createCollectionSchema.safeParse(body);
    if (!parseResult.success) {
        requestLogger.warn({ errors: parseResult.error.issues }, "Validation failed");
        throw new BadRequestError("Invalid request body");
    }

    requestLogger.info({ name: parseResult.data.name }, "Creating collection");
    const collection = await collectionService.createCollection(parseResult.data, clientGuid);
    return NextResponse.json(collection, { status: 201 });
});
