import { apiHandler } from "@/lib/api-middleware";
import { env } from "@/lib/config";
import { BadRequestError } from "@/lib/errors";
import { getRequestLogger } from "@/lib/logger";
import { signPreviewToken } from "@/lib/preview-token";
import { entryService } from "@/services/entryService";
import { AuthedRouteContext } from "@/types/auth";
import { isUuid } from "@/utils/helpers";
import { NextRequest, NextResponse } from "next/server";

/**
 * Issues a short-lived preview token for one entry of the caller's tenant.
 * Ownership is checked (getEntry is tenant-scoped and throws NotFound), so a
 * token can only ever be minted for the caller's own entries.
 */
export const POST = apiHandler(async (
    req: NextRequest,
    { clientGuid, params }: AuthedRouteContext
): Promise<NextResponse> => {
    const { id } = await params;
    if (!isUuid(id)) {
        throw new BadRequestError("Invalid entry ID");
    }
    const requestLogger = getRequestLogger(req, { endpoint: `/api/entries/${id}/preview-token`, clientGuid });
    await entryService.getEntry(id, clientGuid);
    const { token, expiresAt } = signPreviewToken({
        secret: env.AUTH_SECRET,
        clientGuid,
        entryId: id,
    });
    requestLogger.info("Issued entry preview token");
    const res = NextResponse.json({ token, expiresAt });
    res.headers.set("Cache-Control", "no-store");
    return res;
});
