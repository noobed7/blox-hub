import { apiHandler } from "@/lib/api-middleware";
import { BadRequestError } from "@/lib/errors";
import { sharedBlockService } from "@/services/sharedBlockService";
import { AuthedRouteContext } from "@/types/auth";
import { isUuid } from "@/utils/helpers";
import { NextRequest, NextResponse } from "next/server";

/** Discards the unpublished changes of a shared block; the live block is untouched. */
export const DELETE = apiHandler(async (
    _req: NextRequest,
    { clientGuid, params }: AuthedRouteContext
): Promise<NextResponse> => {
    const { id } = await params;
    if (!isUuid(id)) throw new BadRequestError("Shared block ID must be a valid UUID");
    await sharedBlockService.discardDraft(id, clientGuid);
    return new NextResponse(null, { status: 204 });
});
