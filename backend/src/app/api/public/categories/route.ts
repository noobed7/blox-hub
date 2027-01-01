import { publicTenantApiHandler, publicTenantCorsPreflight } from "@/lib/public-tenant-api-handler";
import { getRequestLogger } from "@/lib/logger";
import { categoryService } from "@/services/categoryService";
import { PublicTenantRouteContext } from "@/types/auth";
import { NextRequest, NextResponse } from "next/server";

export const GET = publicTenantApiHandler(async (
    req: NextRequest,
    { clientGuid }: PublicTenantRouteContext
): Promise<NextResponse> => {
    const requestLogger = getRequestLogger(req, { endpoint: "/api/public/categories", clientGuid });
    const { searchParams } = new URL(req.url);
    const collection = searchParams.get("collection") || undefined;

    requestLogger.info({ collection }, "Listing public categories");
    const categories = await categoryService.listPublicCategories(clientGuid, collection);
    return NextResponse.json(categories);
});

export const OPTIONS = publicTenantCorsPreflight;
