import { publicTenantApiHandler, publicTenantCorsPreflight } from "@/lib/public-tenant-api-handler";
import { BadRequestError, TooManyRequestsError } from "@/lib/errors";
import { isRateLimited } from "@/lib/rate-limit";
import { env } from "@/lib/config";
import { isSuspectedBot, signCommentFormToken } from "@/lib/comment-spam-trap";
import { getRequestLogger } from "@/lib/logger";
import { readVoter } from "@/lib/voter-cookie";
import { commentService } from "@/services/commentService";
import { PublicTenantRouteContext } from "@/types/auth";
import { createCommentSchema } from "@/types/comment";
import { isUuid } from "@/utils/helpers";
import { NextRequest, NextResponse } from "next/server";

export const GET = publicTenantApiHandler(async (
    req: NextRequest,
    { clientGuid }: PublicTenantRouteContext
): Promise<NextResponse> => {
    const requestLogger = getRequestLogger(req, {
        endpoint: '/api/public/comments',
        clientGuid
    });

    const { searchParams } = new URL(req.url);
    const pageId = searchParams.get('pageId');

    if (!pageId) {
        throw new BadRequestError('pageId query parameter is required');
    }

    if (!isUuid(pageId)) {
        throw new BadRequestError('pageId must be a valid UUID');
    }

    const entryId = searchParams.get('entryId') ?? undefined;
    if (entryId && !isUuid(entryId)) {
        throw new BadRequestError('entryId must be a valid UUID');
    }

    requestLogger.info({ pageId, entryId }, 'Listing public comments');
    const comments = await commentService.listPublicComments(pageId, clientGuid, entryId, readVoter(req));

    const formToken = signCommentFormToken(clientGuid, env.AUTH_SECRET);

    return NextResponse.json({ comments, formToken }, { headers: { "Cache-Control": "private, no-store" } });
});

export const POST = publicTenantApiHandler(async (
    req: NextRequest,
    { clientGuid }: PublicTenantRouteContext
): Promise<NextResponse> => {
    const requestLogger = getRequestLogger(req, {
        endpoint: '/api/public/comments',
        clientGuid
    });

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    if (isRateLimited(`comment:${clientGuid}:${ip}`, 5, 60_000)) {
        throw new TooManyRequestsError("Too many comments, try again shortly");
    }

    const body = await req.json();
    const parseResult = createCommentSchema.safeParse(body);
    if (!parseResult.success) {
        requestLogger.warn({ errors: parseResult.error.issues }, 'Validation failed');
        throw new BadRequestError('Invalid request body');
    }

    requestLogger.info({ pageId: parseResult.data.pageId, entryId: parseResult.data.entryId }, 'Creating public comment');
    // Answered like any other comment, so a bot cannot tell it was caught.
    const suspectedBot = isSuspectedBot(body, clientGuid, env.AUTH_SECRET);
    const comment = await commentService.submitPublicComment(parseResult.data, clientGuid, { suspectedBot });

    return NextResponse.json(comment, { status: 201 });
});

export const OPTIONS = publicTenantCorsPreflight;
