import { apiHandler } from "@/lib/api-middleware";
import { BadRequestError } from "@/lib/errors";
import { getRequestLogger } from "@/lib/logger";
import { commentService } from "@/services/commentService";
import { AuthedRouteContext } from "@/types/auth";
import { COMMENT_STATUS, CommentStatus } from "@/constants/commentStatus";
import { NextRequest, NextResponse } from "next/server";

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

const VALID_STATUSES = new Set(Object.values(COMMENT_STATUS));

export const GET = apiHandler(async (
    req: NextRequest,
    { clientGuid }: AuthedRouteContext
): Promise<NextResponse> => {
    const requestLogger = getRequestLogger(req, {
        endpoint: '/api/comments',
        clientGuid
    });

    const { searchParams } = req.nextUrl;

    const rawPage = Number(searchParams.get('page'));
    const rawLimit = Number(searchParams.get('limit'));
    const rawStatus = searchParams.get('status');

    const pageParam = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
    const limitParam = Number.isInteger(rawLimit) && rawLimit >= 1
        ? Math.min(rawLimit, MAX_LIMIT)
        : DEFAULT_LIMIT;

    let statusParam: CommentStatus | undefined;
    if (rawStatus) {
        if (!VALID_STATUSES.has(rawStatus as CommentStatus)) {
            throw new BadRequestError('Invalid status filter');
        }
        statusParam = rawStatus as CommentStatus;
    }

    requestLogger.info({ page: pageParam, limit: limitParam, status: statusParam }, 'Listing comments');
    const result = await commentService.listComments(clientGuid, pageParam, limitParam, statusParam);
    return NextResponse.json(result);
});
