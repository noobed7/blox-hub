import { apiHandler } from "@/lib/api-middleware";
import { BadRequestError } from "@/lib/errors";
import { getRequestLogger } from "@/lib/logger";
import { entryService } from "@/services/entryService";
import { AuthedRouteContext } from "@/types/auth";
import { updateEntrySchema } from "@/types/collection";
import { isUuid } from "@/utils/helpers";
import { NextRequest, NextResponse } from "next/server";

export const GET = apiHandler(async (
    req: NextRequest,
    { clientGuid, params }: AuthedRouteContext
): Promise<NextResponse> => {
    const { id } = await params;
    if (!isUuid(id)) {
        throw new BadRequestError("Invalid entry ID");
    }
    const requestLogger = getRequestLogger(req, { endpoint: `/api/entries/${id}`, clientGuid });
    requestLogger.info("Getting entry");
    const entry = await entryService.getEntry(id, clientGuid);
    return NextResponse.json(entry);
});

export const PUT = apiHandler(async (
    req: NextRequest,
    { clientGuid, params }: AuthedRouteContext
): Promise<NextResponse> => {
    const { id } = await params;
    if (!isUuid(id)) {
        throw new BadRequestError("Invalid entry ID");
    }
    const requestLogger = getRequestLogger(req, { endpoint: `/api/entries/${id}`, clientGuid });

    const body = await req.json();
    const parseResult = updateEntrySchema.safeParse(body);
    if (!parseResult.success) {
        requestLogger.warn({ errors: parseResult.error.issues }, "Validation failed");
        throw new BadRequestError("Invalid request body");
    }

    requestLogger.info("Updating entry");
    const entry = await entryService.updateEntry(id, parseResult.data, clientGuid);
    return NextResponse.json(entry);
});

export const DELETE = apiHandler(async (
    req: NextRequest,
    { clientGuid, params }: AuthedRouteContext
): Promise<NextResponse> => {
    const { id } = await params;
    if (!isUuid(id)) {
        throw new BadRequestError("Invalid entry ID");
    }
    const requestLogger = getRequestLogger(req, { endpoint: `/api/entries/${id}`, clientGuid });
    requestLogger.info("Deleting entry");
    await entryService.deleteEntry(id, clientGuid);
    return new NextResponse(null, { status: 204 });
});
