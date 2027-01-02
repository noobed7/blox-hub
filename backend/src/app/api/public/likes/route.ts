import { publicTenantApiHandler, publicTenantCorsPreflight } from "@/lib/public-tenant-api-handler";
import { BadRequestError } from "@/lib/errors";
import { enforceFormRateLimit } from "@/lib/public-form";
import { readOrCreateVoter, readVoter, rememberVoter } from "@/lib/voter-cookie";
import { likeService } from "@/services/likeService";
import { PublicTenantRouteContext } from "@/types/auth";
import { isUuid } from "@/utils/helpers";
import { NextRequest, NextResponse } from "next/server";

/** Exactly one of pageId / entryId, both valid UUIDs. */
const readIds = (params: URLSearchParams) => {
    const pageId = params.get("pageId") ?? undefined;
    const entryId = params.get("entryId") ?? undefined;
    if ((pageId && !isUuid(pageId)) || (entryId && !isUuid(entryId)) || (!pageId && !entryId)) {
        throw new BadRequestError("pageId or entryId must be a valid UUID");
    }
    return { pageId, entryId };
};

/** Like count and whether this browser already liked. */
export const GET = publicTenantApiHandler(async (
    req: NextRequest,
    { clientGuid }: PublicTenantRouteContext
): Promise<NextResponse> => {
    const state = await likeService.get(clientGuid, readIds(new URL(req.url).searchParams), readVoter(req));
    return NextResponse.json(state, { headers: { "Cache-Control": "private, no-store" } });
});

const write = (liked: boolean) => publicTenantApiHandler(async (
    req: NextRequest,
    { clientGuid }: PublicTenantRouteContext
): Promise<NextResponse> => {
    enforceFormRateLimit(req, "like", clientGuid, 20, 3000);
    const { browserId, isNew } = readOrCreateVoter(req);
    const state = await likeService.set(clientGuid, readIds(new URL(req.url).searchParams), browserId, liked);
    const res = NextResponse.json(state, { headers: { "Cache-Control": "private, no-store" } });
    if (isNew) rememberVoter(res, browserId);
    return res;
});

/** Like (one per browser; repeating it changes nothing). */
export const POST = write(true);
/** Take the like back. */
export const DELETE = write(false);

export const OPTIONS = publicTenantCorsPreflight;
