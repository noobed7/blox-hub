import { apiHandler } from "@/lib/api-middleware";
import { BadRequestError } from "@/lib/errors";
import { getRequestLogger } from "@/lib/logger";
import { sharedBlockService, updateSharedBlockSchema } from "@/services/sharedBlockService";
import { AuthedRouteContext } from "@/types/auth";
import { isUuid } from "@/utils/helpers";
import { NextRequest, NextResponse } from "next/server";

export const PUT = apiHandler(async (
    req: NextRequest,
    { clientGuid, params }: AuthedRouteContext
): Promise<NextResponse> => {
    const { id } = await params;
    const requestLogger = getRequestLogger(req, { endpoint: `/api/shared-blocks/${id}`, clientGuid });
    if (!isUuid(id)) throw new BadRequestError("Shared block ID must be a valid UUID");

    const parseResult = updateSharedBlockSchema.safeParse(await req.json());
    if (!parseResult.success) {
        requestLogger.warn({ errors: parseResult.error.issues }, "Validation failed");
        throw new BadRequestError("Invalid request body");
    }
    const row = await sharedBlockService.update(id, parseResult.data, clientGuid);
    return NextResponse.json(row);
});

export const DELETE = apiHandler(async (
    req: NextRequest,
    { clientGuid, params }: AuthedRouteContext
): Promise<NextResponse> => {
    const { id } = await params;
    getRequestLogger(req, { endpoint: `/api/shared-blocks/${id}`, clientGuid }).info("Deleting shared block");
    if (!isUuid(id)) throw new BadRequestError("Shared block ID must be a valid UUID");
    return NextResponse.json(await sharedBlockService.delete(id, clientGuid));
});
