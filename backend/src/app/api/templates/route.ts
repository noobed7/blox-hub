import { apiHandler } from "@/lib/api-middleware";
import { BadRequestError } from "@/lib/errors";
import { createTemplateSchema, savedTemplateService } from "@/services/savedTemplateService";
import { AuthedRouteContext } from "@/types/auth";
import { NextRequest, NextResponse } from "next/server";

export const GET = apiHandler(async (
    _req: NextRequest,
    { clientGuid }: AuthedRouteContext
): Promise<NextResponse> => NextResponse.json(await savedTemplateService.list(clientGuid)));

export const POST = apiHandler(async (
    req: NextRequest,
    { clientGuid }: AuthedRouteContext
): Promise<NextResponse> => {
    const parsed = createTemplateSchema.safeParse(await req.json());
    if (!parsed.success) throw new BadRequestError("Invalid request body");
    return NextResponse.json(await savedTemplateService.create(parsed.data, clientGuid), { status: 201 });
});
