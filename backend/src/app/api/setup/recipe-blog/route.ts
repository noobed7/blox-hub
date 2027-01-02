import { apiHandler } from "@/lib/api-middleware";
import { getRequestLogger } from "@/lib/logger";
import { recipeBlogSetupService } from "@/services/recipeBlogSetupService";
import { AuthedRouteContext } from "@/types/auth";
import { NextRequest, NextResponse } from "next/server";

/** Idempotent, tenant-scoped "Set up recipe blog". Never overwrites content. */
export const POST = apiHandler(async (
    req: NextRequest,
    { clientGuid }: AuthedRouteContext
): Promise<NextResponse> => {
    const requestLogger = getRequestLogger(req, { endpoint: "/api/setup/recipe-blog", clientGuid });
    requestLogger.info("Setting up recipe blog");
    const result = await recipeBlogSetupService.setup(clientGuid);
    return NextResponse.json(result);
});
