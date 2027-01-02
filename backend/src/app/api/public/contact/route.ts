import { publicTenantApiHandler, publicTenantCorsPreflight } from "@/lib/public-tenant-api-handler";
import { BadRequestError } from "@/lib/errors";
import { enforceFormRateLimit, readJsonBody } from "@/lib/public-form";
import { getRequestLogger } from "@/lib/logger";
import { contactMessageService } from "@/services/contactMessageService";
import { PublicTenantRouteContext } from "@/types/auth";
import { contactMessageSchema } from "@/types/contact";
import { NextRequest, NextResponse } from "next/server";

export const POST = publicTenantApiHandler(async (
    req: NextRequest,
    { clientGuid }: PublicTenantRouteContext
): Promise<NextResponse> => {
    const requestLogger = getRequestLogger(req, { endpoint: '/api/public/contact', clientGuid });

    enforceFormRateLimit(req, "contact", clientGuid, 3, 100);

    const parseResult = contactMessageSchema.safeParse(await readJsonBody(req));
    if (!parseResult.success) {
        requestLogger.warn({ errors: parseResult.error.issues }, 'Validation failed');
        throw new BadRequestError('Invalid request body');
    }

    if (parseResult.data.website) {
        requestLogger.info('Contact honeypot triggered');
        return NextResponse.json({ ok: true }, { status: 201 });
    }

    await contactMessageService.submit(parseResult.data, clientGuid);
    return NextResponse.json({ ok: true }, { status: 201 });
});

export const OPTIONS = publicTenantCorsPreflight;
