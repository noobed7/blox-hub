import { publicTenantApiHandler, publicTenantCorsPreflight } from "@/lib/public-tenant-api-handler";
import { BadRequestError } from "@/lib/errors";
import { enforceFormRateLimit } from "@/lib/public-form";
import { likeService } from "@/services/likeService";
import { PublicTenantRouteContext } from "@/types/auth";
import { isUuid } from "@/utils/helpers";
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";

const COOKIE = "bh_voter";

/** Exactly one of pageId / entryId, both valid UUIDs. */
const readIds = (params: URLSearchParams) => {
    const pageId = params.get("pageId") ?? undefined;
    const entryId = params.get("entryId") ?? undefined;
    if ((pageId && !isUuid(pageId)) || (entryId && !isUuid(entryId)) || (!pageId && !entryId)) {
        throw new BadRequestError("pageId or entryId must be a valid UUID");
    }
    return { pageId, entryId };
};

const respond = (body: unknown, browserId: string, isNew: boolean) => {
    const res = NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } });
    if (isNew) {
        res.cookies.set(COOKIE, browserId, {
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production",
            path: "/",
            maxAge: 60 * 60 * 24 * 365,
        });
    }
    return res;
};

/** Like count and whether this browser already liked. */
export const GET = publicTenantApiHandler(async (
    req: NextRequest,
    { clientGuid }: PublicTenantRouteContext
): Promise<NextResponse> => {
    const state = await likeService.get(clientGuid, readIds(new URL(req.url).searchParams), req.cookies.get(COOKIE)?.value);
    return NextResponse.json(state, { headers: { "Cache-Control": "private, no-store" } });
});

const write = (liked: boolean) => publicTenantApiHandler(async (
    req: NextRequest,
    { clientGuid }: PublicTenantRouteContext
): Promise<NextResponse> => {
    enforceFormRateLimit(req, "like", clientGuid, 20, 3000);
    const existing = req.cookies.get(COOKIE)?.value;
    const browserId = existing && isUuid(existing) ? existing : randomUUID();
    const state = await likeService.set(clientGuid, readIds(new URL(req.url).searchParams), browserId, liked);
    return respond(state, browserId, browserId !== existing);
});

/** Like (one per browser; repeating it changes nothing). */
export const POST = write(true);
/** Take the like back. */
export const DELETE = write(false);

export const OPTIONS = publicTenantCorsPreflight;
