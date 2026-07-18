import { publicTenantApiHandler, publicTenantCorsPreflight } from "@/lib/public-tenant-api-handler";
import { getRequestLogger } from "@/lib/logger";
import { pageService } from "@/services/pageService";
import { PublicTenantRouteContext } from "@/types/auth";
import { NextRequest, NextResponse } from "next/server";
import { BadRequestError } from "@/lib/errors";

const MAX_CATEGORY_LENGTH = 255;

export const GET = publicTenantApiHandler(async (
    req: NextRequest,
    { clientGuid }: PublicTenantRouteContext
): Promise<NextResponse> => {
    const requestLogger = getRequestLogger(req, {
        endpoint: '/api/public/pages',
        clientGuid
    });

    const { searchParams } = new URL(req.url);
    const rawCategory = searchParams.get('category')?.trim() || undefined;

    if (rawCategory !== undefined && rawCategory.length > MAX_CATEGORY_LENGTH) {
        throw new BadRequestError('Category value is too long');
    }

    const category = rawCategory || undefined;

    requestLogger.info({ category }, 'Listing pages');

    const pages = await pageService.listPublicPages(clientGuid, category);

    return NextResponse.json({ pages });
});

export const OPTIONS = publicTenantCorsPreflight;