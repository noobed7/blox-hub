import { apiHandler } from "@/lib/api-middleware";
import { BadRequestError } from "@/lib/errors";
import { savedTemplateService, updateTemplateSchema } from "@/services/savedTemplateService";
import { AuthedRouteContext } from "@/types/auth";
import { isUuid } from "@/utils/helpers";
import { NextRequest, NextResponse } from "next/server";

const templateId = async (params: AuthedRouteContext["params"]) => {
    const { id } = await params;
    if (!isUuid(id)) throw new BadRequestError("Template ID must be a valid UUID");
    return id;
};

export const PUT = apiHandler(async (
    req: NextRequest,
    { clientGuid, params }: AuthedRouteContext
): Promise<NextResponse> => {
    const id = await templateId(params);
    const parsed = updateTemplateSchema.safeParse(await req.json());
    if (!parsed.success) throw new BadRequestError("Invalid request body");
    return NextResponse.json(await savedTemplateService.update(id, parsed.data, clientGuid));
});

export const DELETE = apiHandler(async (
    _req: NextRequest,
    { clientGuid, params }: AuthedRouteContext
): Promise<NextResponse> => {
    await savedTemplateService.delete(await templateId(params), clientGuid);
    return new NextResponse(null, { status: 204 });
});
