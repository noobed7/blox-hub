import { apiHandler } from "@/lib/api-middleware";
import { BadRequestError } from "@/lib/errors";
import { getRequestLogger } from "@/lib/logger";
import { settingsService } from "@/services/settingsService";
import { AuthedRouteContext } from "@/types/auth";
import { updateSettingsSchema } from "@/types/settings";
import { NextRequest, NextResponse } from "next/server";

export const GET = apiHandler(async (
    req: NextRequest,
    { clientGuid }: AuthedRouteContext
): Promise<NextResponse> => {
    const requestLogger = getRequestLogger(req, {
        endpoint: '/api/settings',
        clientGuid
    });

    requestLogger.info('Fetching settings');
    const settings = await settingsService.getSettings(clientGuid);
    return NextResponse.json(settings);
});

export const PUT = apiHandler(async (
    req: NextRequest,
    { clientGuid }: AuthedRouteContext
): Promise<NextResponse> => {
    const requestLogger = getRequestLogger(req, {
        endpoint: '/api/settings',
        clientGuid
    });

    const body = await req.json();
    const parseResult = updateSettingsSchema.safeParse(body);
    if (!parseResult.success) {
        requestLogger.warn({ errors: parseResult.error.issues }, 'Validation failed');
        throw new BadRequestError('Invalid request body');
    }

    requestLogger.info('Updating settings');
    const settings = await settingsService.updateSettings(parseResult.data, clientGuid);

    return NextResponse.json(settings);
});
