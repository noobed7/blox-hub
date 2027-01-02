import { apiHandler } from "@/lib/api-middleware";
import { BadRequestError } from "@/lib/errors";
import { getRequestLogger } from "@/lib/logger";
import { contactMessageService } from "@/services/contactMessageService";
import { AuthedRouteContext } from "@/types/auth";
import { updateContactMessageSchema } from "@/types/contact";
import { NextRequest, NextResponse } from "next/server";

type Params = { id: string };

export const PUT = apiHandler<Params>(async (
    req: NextRequest,
    { clientGuid, params }: AuthedRouteContext<Params>
): Promise<NextResponse> => {
    const { id } = await params;
    const requestLogger = getRequestLogger(req, { endpoint: `/api/contact-messages/${id}`, clientGuid });

    const parseResult = updateContactMessageSchema.safeParse(await req.json().catch(() => null));
    if (!parseResult.success) {
        throw new BadRequestError('Invalid request body');
    }

    requestLogger.info({ messageId: id }, 'Updating contact message');
    return NextResponse.json(await contactMessageService.setRead(id, clientGuid, parseResult.data.isRead));
});

export const DELETE = apiHandler<Params>(async (
    req: NextRequest,
    { clientGuid, params }: AuthedRouteContext<Params>
): Promise<NextResponse> => {
    const { id } = await params;
    getRequestLogger(req, { endpoint: `/api/contact-messages/${id}`, clientGuid }).info({ messageId: id }, 'Deleting contact message');
    await contactMessageService.delete(id, clientGuid);
    return NextResponse.json({ success: true });
});
