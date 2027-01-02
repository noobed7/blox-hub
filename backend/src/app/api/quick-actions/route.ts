import { apiHandler } from "@/lib/api-middleware";
import { BadRequestError } from "@/lib/errors";
import { quickActionService } from "@/services/quickActionService";
import { AuthedRouteContext } from "@/types/auth";
import { updateQuickActionsSchema } from "@/types/quickActions";
import { NextRequest, NextResponse } from "next/server";

export const GET = apiHandler(async (
    _req: NextRequest,
    { clientGuid }: AuthedRouteContext
): Promise<NextResponse> => NextResponse.json(await quickActionService.get(clientGuid)));

export const PUT = apiHandler(async (
    req: NextRequest,
    { clientGuid }: AuthedRouteContext
): Promise<NextResponse> => {
    const parsed = updateQuickActionsSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new BadRequestError("Invalid request body");
    return NextResponse.json(await quickActionService.update(parsed.data.actions, clientGuid));
});
