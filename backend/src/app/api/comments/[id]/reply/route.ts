import { apiHandler } from "@/lib/api-middleware";
import { BadRequestError } from "@/lib/errors";
import { getRequestLogger } from "@/lib/logger";
import { commentService } from "@/services/commentService";
import { AuthedRouteContext } from "@/types/auth";
import { createReplySchema } from "@/types/comment";
import { NextRequest, NextResponse } from "next/server";

type Params = { id: string };

export const POST = apiHandler<Params>(async (
    req: NextRequest,
    { clientGuid, params }: AuthedRouteContext<Params>
): Promise<NextResponse> => {
    const { id } = await params;
    const requestLogger = getRequestLogger(req, {
        endpoint: `/api/comments/${id}/reply`,
        clientGuid
    });

    const body = await req.json();
    const parseResult = createReplySchema.safeParse(body);
    if (!parseResult.success) {
        requestLogger.warn({ errors: parseResult.error.issues }, 'Validation failed');
        throw new BadRequestError('Invalid request body');
    }

    requestLogger.info({ parentId: id }, 'Creating admin reply');
    const reply = await commentService.createAdminReply(id, parseResult.data, clientGuid);

    return NextResponse.json(reply, { status: 201 });
});
