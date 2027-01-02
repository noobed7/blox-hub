import { publicTenantApiHandler, publicTenantCorsPreflight } from "@/lib/public-tenant-api-handler";
import { BadRequestError } from "@/lib/errors";
import { enforceFormRateLimit } from "@/lib/public-form";
import { readOrCreateVoter, rememberVoter } from "@/lib/voter-cookie";
import { commentService } from "@/services/commentService";
import { PublicTenantRouteContext } from "@/types/auth";
import { isUuid } from "@/utils/helpers";
import { NextRequest, NextResponse } from "next/server";

const write = (helpful: boolean) => publicTenantApiHandler(async (
    req: NextRequest,
    { clientGuid }: PublicTenantRouteContext
): Promise<NextResponse> => {
    enforceFormRateLimit(req, "helpful", clientGuid, 30, 3000);
    const commentId = new URL(req.url).searchParams.get("commentId");
    if (!commentId || !isUuid(commentId)) {
        throw new BadRequestError("commentId must be a valid UUID");
    }
    const { browserId, isNew } = readOrCreateVoter(req);
    const state = await commentService.setHelpful(commentId, clientGuid, browserId, helpful);
    const res = NextResponse.json(state, { headers: { "Cache-Control": "private, no-store" } });
    if (isNew) rememberVoter(res, browserId);
    return res;
});

/** Mark a comment as helpful (one per browser; repeating it changes nothing). */
export const POST = write(true);
/** Take it back. */
export const DELETE = write(false);

export const OPTIONS = publicTenantCorsPreflight;
