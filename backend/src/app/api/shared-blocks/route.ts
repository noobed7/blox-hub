import { apiHandler } from "@/lib/api-middleware";
import { BadRequestError } from "@/lib/errors";
import { getRequestLogger } from "@/lib/logger";
import { createSharedBlockSchema, sharedBlockService } from "@/services/sharedBlockService";
import { AuthedRouteContext } from "@/types/auth";
import { NextRequest, NextResponse } from "next/server";

export const GET = apiHandler(async (
    req: NextRequest,
    { clientGuid }: AuthedRouteContext
): Promise<NextResponse> => {
    getRequestLogger(req, { endpoint: "/api/shared-blocks", clientGuid }).info("Listing shared blocks");
    return NextResponse.json(await sharedBlockService.list(clientGuid));
});

export const POST = apiHandler(async (
    req: NextRequest,
    { clientGuid }: AuthedRouteContext
): Promise<NextResponse> => {
    const requestLogger = getRequestLogger(req, { endpoint: "/api/shared-blocks", clientGuid });
    const parseResult = createSharedBlockSchema.safeParse(await req.json());
    if (!parseResult.success) {
        requestLogger.warn({ errors: parseResult.error.issues }, "Validation failed");
        throw new BadRequestError("Invalid request body");
    }
    const block = await sharedBlockService.create(parseResult.data, clientGuid);
    return NextResponse.json(block, { status: 201 });
});
