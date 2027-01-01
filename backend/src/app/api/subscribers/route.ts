import { apiHandler } from "@/lib/api-middleware";
import { getRequestLogger } from "@/lib/logger";
import { subscriberService } from "@/services/subscriberService";
import { AuthedRouteContext } from "@/types/auth";
import { NextRequest, NextResponse } from "next/server";

const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 100;

export const GET = apiHandler(async (
    req: NextRequest,
    { clientGuid }: AuthedRouteContext
): Promise<NextResponse> => {
    const requestLogger = getRequestLogger(req, { endpoint: '/api/subscribers', clientGuid });
    const { searchParams } = req.nextUrl;

    const rawPage = Number(searchParams.get('page'));
    const rawLimit = Number(searchParams.get('limit'));
    const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
    const limit = Number.isInteger(rawLimit) && rawLimit >= 1 ? Math.min(rawLimit, MAX_LIMIT) : DEFAULT_LIMIT;
    const search = searchParams.get('search')?.trim().slice(0, 100) || undefined;

    requestLogger.info({ page, limit }, 'Listing subscribers');
    return NextResponse.json(await subscriberService.list(clientGuid, page, limit, search));
});
