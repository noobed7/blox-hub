import { publicTenantApiHandler, publicTenantCorsPreflight } from "@/lib/public-tenant-api-handler";
import { getRequestLogger } from "@/lib/logger";
import { entryRepository } from "@/repository/entryRepository";
import { PublicTenantRouteContext } from "@/types/auth";
import { NextRequest, NextResponse } from "next/server";

const MIN_QUERY_LENGTH = 2;
const MAX_QUERY_LENGTH = 100;
const DEFAULT_LIMIT = 8;
const MAX_LIMIT = 20;

export const GET = publicTenantApiHandler(async (
    req: NextRequest,
    { clientGuid }: PublicTenantRouteContext
): Promise<NextResponse> => {
    const requestLogger = getRequestLogger(req, { endpoint: "/api/public/search", clientGuid });
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") ?? "").trim().slice(0, MAX_QUERY_LENGTH);
    const limit = Math.min(MAX_LIMIT, Math.max(1, Number(searchParams.get("limit")) || DEFAULT_LIMIT));

    if ([...q].length < MIN_QUERY_LENGTH) {
        return NextResponse.json({ results: [] });
    }

    requestLogger.info({ qLength: q.length, limit }, "Searching public entries");
    const rows = await entryRepository.searchPublished(clientGuid, q, limit);
    return NextResponse.json({
        results: rows.map((r) => ({
            title: r.title,
            excerpt: r.excerpt,
            slug: r.slug,
            url: `/${r.basePath}/${r.slug}`,
        })),
    });
});

export const OPTIONS = publicTenantCorsPreflight;
