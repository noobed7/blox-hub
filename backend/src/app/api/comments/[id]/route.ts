import { apiHandler } from "@/lib/api-middleware";
import { BadRequestError } from "@/lib/errors";
import { getRequestLogger } from "@/lib/logger";
import { commentService } from "@/services/commentService";
import { AuthedRouteContext } from "@/types/auth";
import { updateCommentStatusSchema } from "@/types/comment";
import { NextRequest, NextResponse } from "next/server";

type Params = { id: string };

export const PUT = apiHandler<Params>(async (
    req: NextRequest,
    { clientGuid, params }: AuthedRouteContext<Params>
): Promise<NextResponse> => {
    const { id } = await params;
    const requestLogger = getRequestLogger(req, {
        endpoint: `/api/comments/${id}`,
        clientGuid
    });

    const body = await req.json();
    const parseResult = updateCommentStatusSchema.safeParse(body);
    if (!parseResult.success) {
        requestLogger.warn({ errors: parseResult.error.issues }, 'Validation failed');
        throw new BadRequestError('Invalid request body');
    }

    requestLogger.info({ commentId: id, status: parseResult.data.status }, 'Updating comment status');
    const updated = await commentService.updateStatus(id, clientGuid, parseResult.data.status);

    return NextResponse.json(updated);
});

export const DELETE = apiHandler<Params>(async (
    req: NextRequest,
    { clientGuid, params }: AuthedRouteContext<Params>
): Promise<NextResponse> => {
    const { id } = await params;
    const requestLogger = getRequestLogger(req, {
        endpoint: `/api/comments/${id}`,
        clientGuid
    });

    requestLogger.info({ commentId: id }, 'Deleting comment');
    await commentService.deleteComment(id, clientGuid);

    return NextResponse.json({ success: true });
});
