import { publicTenantApiHandler, publicTenantCorsPreflight } from "@/lib/public-tenant-api-handler";
import { getRequestLogger } from "@/lib/logger";
import { entryService } from "@/services/entryService";
import { PublicTenantRouteContext } from "@/types/auth";
import { NextRequest, NextResponse } from "next/server";

export const GET = publicTenantApiHandler(async (
    req: NextRequest,
    { clientGuid, params }: PublicTenantRouteContext<{ slug: string; entrySlug: string }>
): Promise<NextResponse> => {
    const { slug, entrySlug } = await params;
    const requestLogger = getRequestLogger(req, {
        endpoint: `/api/public/collections/${slug}/entries/${entrySlug}`,
        clientGuid,
    });

    requestLogger.info({ slug, entrySlug }, "Getting public entry");
    const entry = await entryService.getPublicEntry(slug, entrySlug, clientGuid);
    return NextResponse.json(entry);
});

export const OPTIONS = publicTenantCorsPreflight;
