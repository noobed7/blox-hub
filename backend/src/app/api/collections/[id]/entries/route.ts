import { apiHandler } from "@/lib/api-middleware";
import { BadRequestError } from "@/lib/errors";
import { getRequestLogger } from "@/lib/logger";
import { entryService } from "@/services/entryService";
import { AuthedRouteContext } from "@/types/auth";
import { createEntrySchema } from "@/types/collection";
import { ENTRY_STATUS } from "@/constants/entryStatus";
import { isUuid } from "@/utils/helpers";
import { NextRequest, NextResponse } from "next/server";

export const GET = apiHandler(async (
    req: NextRequest,
    { clientGuid, params }: AuthedRouteContext
): Promise<NextResponse> => {
    const { id } = await params;
    if (!isUuid(id)) {
        throw new BadRequestError("Invalid collection ID");
    }
    const requestLogger = getRequestLogger(req, {
        endpoint: `/api/collections/${id}/entries`,
        clientGuid,
    });

    const { searchParams } = new URL(req.url);
    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit")) || 50));
    const statusParam = searchParams.get("status");
    const status =
        statusParam === ENTRY_STATUS.DRAFT || statusParam === ENTRY_STATUS.PUBLISHED
            ? statusParam
            : undefined;
    const categoryId = searchParams.get("categoryId") || undefined;

    const q = searchParams.get("q")?.trim().slice(0, 200) || undefined;
    const orderByParam = searchParams.get("orderBy");
    const orderBy =
        orderByParam === "title" || orderByParam === "publishedOn" || orderByParam === "createdOn"
            ? orderByParam
            : undefined;
    const order = searchParams.get("order") === "asc" ? "asc" : "desc";

    requestLogger.info("Listing entries");
    const result = await entryService.listEntries(id, clientGuid, {
        page,
        limit,
        status,
        categoryId,
        search: q,
        orderBy,
        order,
    });
    return NextResponse.json(result);
});

export const POST = apiHandler(async (
    req: NextRequest,
    { clientGuid, params }: AuthedRouteContext
): Promise<NextResponse> => {
    const { id } = await params;
    if (!isUuid(id)) {
        throw new BadRequestError("Invalid collection ID");
    }
    const requestLogger = getRequestLogger(req, {
        endpoint: `/api/collections/${id}/entries`,
        clientGuid,
    });

    const body = await req.json();
    const parseResult = createEntrySchema.safeParse(body);
    if (!parseResult.success) {
        requestLogger.warn({ errors: parseResult.error.issues }, "Validation failed");
        throw new BadRequestError("Invalid request body");
    }

    requestLogger.info({ title: parseResult.data.title }, "Creating entry");
    const entry = await entryService.createEntry(id, parseResult.data, clientGuid);
    return NextResponse.json(entry, { status: 201 });
});
