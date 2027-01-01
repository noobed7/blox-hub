import { publicTenantApiHandler, publicTenantCorsPreflight } from "@/lib/public-tenant-api-handler";
import { getRequestLogger } from "@/lib/logger";
import { entryService } from "@/services/entryService";
import { PublicTenantRouteContext } from "@/types/auth";
import { NextRequest, NextResponse } from "next/server";

export const GET = publicTenantApiHandler(async (
    req: NextRequest,
    { clientGuid, params }: PublicTenantRouteContext
): Promise<NextResponse> => {
    const { slug } = await params;
    const requestLogger = getRequestLogger(req, {
        endpoint: `/api/public/collections/${slug}/entries`,
        clientGuid,
    });

    const { searchParams } = new URL(req.url);
    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit")) || 12));
    const categorySlug = searchParams.get("category") || undefined;

    requestLogger.info({ slug, page, categorySlug }, "Listing public entries");
    const result = await entryService.listPublicEntries(slug, clientGuid, {
        categorySlug,
        page,
        limit,
    });
    return NextResponse.json(result);
});

export const OPTIONS = publicTenantCorsPreflight;
