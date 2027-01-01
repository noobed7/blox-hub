import { apiHandler } from "@/lib/api-middleware";
import { getRequestLogger } from "@/lib/logger";
import { recipeBlogSetupService } from "@/services/recipeBlogSetupService";
import { AuthedRouteContext } from "@/types/auth";
import { NextRequest, NextResponse } from "next/server";

/**
 * Explicit repair: creates new standard list + single-recipe template pages and
 * assigns them to the recipe collection. Never edits or deletes existing pages.
 */
export const POST = apiHandler(async (
    req: NextRequest,
    { clientGuid }: AuthedRouteContext
): Promise<NextResponse> => {
    const requestLogger = getRequestLogger(req, { endpoint: "/api/setup/recipe-pages", clientGuid });
    requestLogger.info("Assigning standard recipe pages");
    const result = await recipeBlogSetupService.useStandardPages(clientGuid);
    return NextResponse.json(result);
});
