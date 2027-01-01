import { apiHandler } from "@/lib/api-middleware";
import { BadRequestError } from "@/lib/errors";
import { getRequestLogger } from "@/lib/logger";
import { categoryService } from "@/services/categoryService";
import { AuthedRouteContext } from "@/types/auth";
import { createCategorySchema } from "@/types/collection";
import { NextRequest, NextResponse } from "next/server";

export const GET = apiHandler(async (
    req: NextRequest,
    { clientGuid }: AuthedRouteContext
): Promise<NextResponse> => {
    const requestLogger = getRequestLogger(req, { endpoint: "/api/categories", clientGuid });
    const { searchParams } = new URL(req.url);
    const collectionId = searchParams.get("collectionId") || undefined;

    requestLogger.info("Listing categories");
    const categories = await categoryService.listCategories(clientGuid, collectionId);
    return NextResponse.json(categories);
});

export const POST = apiHandler(async (
    req: NextRequest,
    { clientGuid }: AuthedRouteContext
): Promise<NextResponse> => {
    const requestLogger = getRequestLogger(req, { endpoint: "/api/categories", clientGuid });

    const body = await req.json();
    const parseResult = createCategorySchema.safeParse(body);
    if (!parseResult.success) {
        requestLogger.warn({ errors: parseResult.error.issues }, "Validation failed");
        throw new BadRequestError("Invalid request body");
    }

    requestLogger.info({ name: parseResult.data.name }, "Creating category");
    const category = await categoryService.createCategory(parseResult.data, clientGuid);
    return NextResponse.json(category, { status: 201 });
});
