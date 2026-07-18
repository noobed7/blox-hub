import { publicTenantApiHandler, publicTenantCorsPreflight } from "@/lib/public-tenant-api-handler";
import { getRequestLogger } from "@/lib/logger";
import { settingsService } from "@/services/settingsService";
import { PublicTenantRouteContext } from "@/types/auth";
import { NextRequest, NextResponse } from "next/server";

export const GET = publicTenantApiHandler(async (
    req: NextRequest,
    { clientGuid }: PublicTenantRouteContext
): Promise<NextResponse> => {
    const requestLogger = getRequestLogger(req, {
        endpoint: '/api/public/settings',
        clientGuid
    });

    requestLogger.info('Fetching public settings');
    const settings = await settingsService.getPublicSettings(clientGuid);

    return NextResponse.json(settings);
});

export const OPTIONS = publicTenantCorsPreflight;
