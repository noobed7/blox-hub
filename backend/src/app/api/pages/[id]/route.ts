import { apiHandler } from "@/lib/api-middleware";
import { BadRequestError } from "@/lib/errors";
import { getRequestLogger } from "@/lib/logger";
import { pageService } from "@/services/pageService";
import { AuthedRouteContext } from "@/types/auth";
import { updatePageSchema } from "@/types/page";
import { isUuid } from "@/utils/helpers";
import { NextRequest, NextResponse } from "next/server";

export const GET = apiHandler(async (
    req: NextRequest,
    { clientGuid, params }: AuthedRouteContext
): Promise<NextResponse> => {
    const { id } = await params;

    const requestLogger = getRequestLogger(req, {
        endpoint: `/api/pages/${id}`,
        clientGuid
    });

    if (!isUuid(id)) {
        requestLogger.warn({ id }, 'Invalid page Id');
        throw new BadRequestError('Page ID must be a valid UUID');
    }

    requestLogger.info({ id }, 'Fetching page by id');
    const page = await pageService.getPageById(id, clientGuid);
    return NextResponse.json(page);

});

export const PUT = apiHandler(async (
    req: NextRequest,
    { clientGuid, params }: AuthedRouteContext
): Promise<NextResponse> => {
    const { id } = await params;

    const requestLogger = getRequestLogger(req, {
        endpoint: `/api/pages/${id}`,
        clientGuid
    });

    if (!isUuid(id)) {
        requestLogger.warn({ id }, 'Invalid page Id');
        throw new BadRequestError('Page ID must be a valid UUID');
    }

    const body = await req.json();
    const parseResult = updatePageSchema.safeParse(body);

    if (!parseResult.success) {
        requestLogger.warn({ errors: parseResult.error.issues }, 'Validation failed');
        throw new BadRequestError('Invalid request body');
    }

    requestLogger.info({ id, status: parseResult.data.status }, 'Updating page');
    const pair = await pageService.updatePage(id, parseResult.data, clientGuid);

    return NextResponse.json(pair);
});

export const DELETE = apiHandler(async (
    req: NextRequest,
    { clientGuid, params }: AuthedRouteContext
): Promise<NextResponse> => {
    const { id } = await params;

    const requestLogger = getRequestLogger(req, {
        endpoint: `/api/pages/${id}`,
        clientGuid
    });

    if (!isUuid(id)) {
        requestLogger.warn({ id }, 'Invalid page Id');
        throw new BadRequestError('Page ID must be a valid UUID');
    }
    
    requestLogger.info({ id }, 'Deleting page pair');
    await pageService.deletePage(id, clientGuid);

    return new NextResponse(null, { status: 204 });
});
