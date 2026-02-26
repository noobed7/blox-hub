import { apiHandler } from "@/lib/api-middleware";
import { BadRequestError } from "@/lib/errors";
import { getRequestLogger } from "@/lib/logger";
import { pageService } from "@/services/pageService";
import { AuthedRouteContext } from "@/types/auth";
import { createPageSchema } from "@/types/page";
import { NextRequest, NextResponse } from "next/server";

export const GET = apiHandler(async (
    req: NextRequest,
    { clientGuid }: AuthedRouteContext
): Promise<NextResponse> => {
    const requestLogger = getRequestLogger(req, {
        endpoint: '/api/pages',
        clientGuid
    });

    requestLogger.info('Listing pages');
    const pages = await pageService.listPages(clientGuid);
    return NextResponse.json(pages);
});

export const POST = apiHandler(async (
    req: NextRequest,
    { clientGuid }: AuthedRouteContext
): Promise<NextResponse> => {
    const requestLogger = getRequestLogger(req, {
        endpoint: '/api/pages',
        clientGuid
    });

    const body = await req.json();
    const parseResult = createPageSchema.safeParse(body);
    if (!parseResult.success) {
        requestLogger.warn({ errors: parseResult.error.issues }, 'Validation failed');
        throw new BadRequestError('Invalid request body');
    }

    requestLogger.info('Creating page');
    const page = await pageService.createPage(parseResult.data, clientGuid);

    return NextResponse.json(page, { status: 201 });
});
