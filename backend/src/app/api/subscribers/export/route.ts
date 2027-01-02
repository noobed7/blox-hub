import { apiHandler } from "@/lib/api-middleware";
import { getRequestLogger } from "@/lib/logger";
import { subscriberService } from "@/services/subscriberService";
import { AuthedRouteContext } from "@/types/auth";
import { NextRequest, NextResponse } from "next/server";

export const GET = apiHandler(async (
    req: NextRequest,
    { clientGuid }: AuthedRouteContext
): Promise<NextResponse> => {
    getRequestLogger(req, { endpoint: '/api/subscribers/export', clientGuid }).info('Exporting subscribers');
    const csv = await subscriberService.exportCsv(clientGuid);
    return new NextResponse(csv, {
        status: 200,
        headers: {
            "content-type": "text/csv; charset=utf-8",
            "content-disposition": 'attachment; filename="subscribers.csv"',
            "cache-control": "no-store",
        },
    });
});
