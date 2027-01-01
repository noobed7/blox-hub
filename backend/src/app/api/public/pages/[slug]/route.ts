import { publicTenantApiHandler, publicTenantCorsPreflight } from "@/lib/public-tenant-api-handler";
import { getRequestLogger } from "@/lib/logger";
import { pageService } from "@/services/pageService";
import { PublicTenantRouteContext } from "@/types/auth";
import { NextRequest, NextResponse } from "next/server";

export const GET = publicTenantApiHandler(async (
    req: NextRequest,
    { clientGuid, params }: PublicTenantRouteContext
): Promise<NextResponse> => {
    const { slug } = await params;
    const requestLogger = getRequestLogger(req, {
        endpoint: '/api/public/pages/[slug]',
        clientGuid,
        slug
    });

    requestLogger.info('Listing page');

    const page = await pageService.getPublicPage(slug, clientGuid);

    return NextResponse.json(page);
});

export const OPTIONS = publicTenantCorsPreflight;