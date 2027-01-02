import { apiHandler } from "@/lib/api-middleware";
import { getRequestLogger } from "@/lib/logger";
import { contactMessageService } from "@/services/contactMessageService";
import { AuthedRouteContext } from "@/types/auth";
import { NextRequest, NextResponse } from "next/server";

const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 100;

export const GET = apiHandler(async (
    req: NextRequest,
    { clientGuid }: AuthedRouteContext
): Promise<NextResponse> => {
    const requestLogger = getRequestLogger(req, { endpoint: '/api/contact-messages', clientGuid });
    const { searchParams } = req.nextUrl;

    const rawPage = Number(searchParams.get('page'));
    const rawLimit = Number(searchParams.get('limit'));
    const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
    const limit = Number.isInteger(rawLimit) && rawLimit >= 1 ? Math.min(rawLimit, MAX_LIMIT) : DEFAULT_LIMIT;
    const unreadOnly = searchParams.get('unread') === 'true';

    requestLogger.info({ page, limit, unreadOnly }, 'Listing contact messages');
    return NextResponse.json(await contactMessageService.list(clientGuid, page, limit, unreadOnly));
});
