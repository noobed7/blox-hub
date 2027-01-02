import { apiHandler } from "@/lib/api-middleware";
import { settingsService } from "@/services/settingsService";
import { AuthedRouteContext } from "@/types/auth";
import { NextRequest, NextResponse } from "next/server";

/** Discards the unpublished style changes; the live design is untouched. */
export const DELETE = apiHandler(async (
    _req: NextRequest,
    { clientGuid }: AuthedRouteContext
): Promise<NextResponse> => NextResponse.json(await settingsService.discardDesignDraft(clientGuid)));
