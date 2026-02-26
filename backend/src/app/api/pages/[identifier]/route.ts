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
    const { identifier } = await params;

    const requestLogger = getRequestLogger(req, {
        endpoint: `/api/pages/${identifier}`,
        clientGuid
    });

    const lookupType = isUuid(identifier) ? 'id' : 'slug';
    requestLogger.info({ identifier, lookupType }, 'Fetching page');

    const page = isUuid(identifier)
        ? await pageService.getPageById(identifier, clientGuid)
        : await pageService.getPageBySlug(identifier, clientGuid);

    return NextResponse.json(page);
});

export const PUT = apiHandler(async (
    req: NextRequest,
    { clientGuid, params }: AuthedRouteContext
): Promise<NextResponse> => {
    const { identifier } = await params;

    const requestLogger = getRequestLogger(req, {
        endpoint: `/api/pages/${identifier}`,
        clientGuid
    });

    if (!isUuid(identifier)) {
        requestLogger.warn({ identifier }, 'Non-UUID identifier used for PUT');
        throw new BadRequestError('Page ID must be a valid UUID');
    }

    requestLogger.info({ identifier }, 'Updating page');

    const body = await req.json();
    const parseResult = updatePageSchema.safeParse(body);

    if (!parseResult.success) {
        requestLogger.warn({ errors: parseResult.error.issues }, 'Validation failed');
        throw new BadRequestError('Invalid request body');
    } else if (parseResult.data.id !== identifier) {
        requestLogger.warn({ identifier, bodyId: parseResult.data.id }, 'Identifier mismatch');
        throw new BadRequestError('Identifier in URL does not match ID in body');
    }

    const updatedPage = await pageService.updatePage(parseResult.data, clientGuid);

    return NextResponse.json(updatedPage);
});

export const DELETE = apiHandler(async (
    req: NextRequest,
    { clientGuid, params }: AuthedRouteContext
): Promise<NextResponse> => {
    const { identifier } = await params;

    const requestLogger = getRequestLogger(req, {
        endpoint: `/api/pages/${identifier}`,
        clientGuid
    });

    requestLogger.info({ identifier }, 'Deleting page');

    await pageService.deletePage(identifier, clientGuid);

    return new NextResponse(null, { status: 204 });
});
