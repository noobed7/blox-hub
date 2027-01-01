import { apiHandler } from "@/lib/api-middleware";
import { BadRequestError } from "@/lib/errors";
import { getRequestLogger } from "@/lib/logger";
import { categoryService } from "@/services/categoryService";
import { AuthedRouteContext } from "@/types/auth";
import { updateCategorySchema } from "@/types/collection";
import { isUuid } from "@/utils/helpers";
import { NextRequest, NextResponse } from "next/server";

export const PUT = apiHandler(async (
    req: NextRequest,
    { clientGuid, params }: AuthedRouteContext
): Promise<NextResponse> => {
    const { id } = await params;
    if (!isUuid(id)) {
        throw new BadRequestError("Invalid category ID");
    }
    const requestLogger = getRequestLogger(req, { endpoint: `/api/categories/${id}`, clientGuid });

    const body = await req.json();
    const parseResult = updateCategorySchema.safeParse(body);
    if (!parseResult.success) {
        requestLogger.warn({ errors: parseResult.error.issues }, "Validation failed");
        throw new BadRequestError("Invalid request body");
    }

    requestLogger.info("Updating category");
    const category = await categoryService.updateCategory(id, parseResult.data, clientGuid);
    return NextResponse.json(category);
});

export const DELETE = apiHandler(async (
    req: NextRequest,
    { clientGuid, params }: AuthedRouteContext
): Promise<NextResponse> => {
    const { id } = await params;
    if (!isUuid(id)) {
        throw new BadRequestError("Invalid category ID");
    }
    const requestLogger = getRequestLogger(req, { endpoint: `/api/categories/${id}`, clientGuid });
    requestLogger.info("Deleting category");
    await categoryService.deleteCategory(id, clientGuid);
    return new NextResponse(null, { status: 204 });
});
