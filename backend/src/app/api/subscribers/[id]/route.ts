import { apiHandler } from "@/lib/api-middleware";
import { getRequestLogger } from "@/lib/logger";
import { subscriberService } from "@/services/subscriberService";
import { AuthedRouteContext } from "@/types/auth";
import { NextRequest, NextResponse } from "next/server";

type Params = { id: string };

export const DELETE = apiHandler<Params>(async (
    req: NextRequest,
    { clientGuid, params }: AuthedRouteContext<Params>
): Promise<NextResponse> => {
    const { id } = await params;
    getRequestLogger(req, { endpoint: `/api/subscribers/${id}`, clientGuid }).info({ subscriberId: id }, 'Deleting subscriber');
    await subscriberService.delete(id, clientGuid);
    return NextResponse.json({ success: true });
});
