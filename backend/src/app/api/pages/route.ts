import { apiHandler } from "@/lib/api-middleware";
import { BadRequestError } from "@/lib/errors";
import { getRequestLogger } from "@/lib/logger";
import { pageService } from "@/services/pageService";
import { AuthedRouteContext } from "@/types/auth";
import { createPageSchema } from "@/types/page";
import { NextRequest, NextResponse } from "next/server";

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

export const GET = apiHandler(async (
    req: NextRequest,
    { clientGuid }: AuthedRouteContext
): Promise<NextResponse> => {
    const requestLogger = getRequestLogger(req, {
        endpoint: '/api/pages',
        clientGuid
    });

    const { searchParams } = req.nextUrl;

    const rawPage = Number(searchParams.get('page'));
    const rawLimit = Number(searchParams.get('limit'));

    const pageParam = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
    const limitParam = Number.isInteger(rawLimit) && rawLimit >= 1
        ? Math.min(rawLimit, MAX_LIMIT)
        : DEFAULT_LIMIT;
        
    requestLogger.info({ page: pageParam, limit: limitParam }, 'Listing pages');
    const result = await pageService.listPages(clientGuid, pageParam, limitParam);
    return NextResponse.json(result);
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

    requestLogger.info({ status: parseResult.data.status }, 'Creating page');
    const pair = await pageService.createPage(parseResult.data, clientGuid);

    return NextResponse.json(pair, { status: 201 });
});
