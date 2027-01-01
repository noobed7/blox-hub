import { publicTenantApiHandler, publicTenantCorsPreflight } from "@/lib/public-tenant-api-handler";
import { BadRequestError } from "@/lib/errors";
import { enforceFormRateLimit, readJsonBody } from "@/lib/public-form";
import { getRequestLogger } from "@/lib/logger";
import { subscriberService } from "@/services/subscriberService";
import { PublicTenantRouteContext } from "@/types/auth";
import { subscribeSchema } from "@/types/newsletter";
import { NextRequest, NextResponse } from "next/server";

/**
 * Newsletter sign-up. The response is identical for new and already-known
 * addresses (and for honeypot hits) so membership is never revealed.
 */
export const POST = publicTenantApiHandler(async (
    req: NextRequest,
    { clientGuid }: PublicTenantRouteContext
): Promise<NextResponse> => {
    const requestLogger = getRequestLogger(req, { endpoint: '/api/public/newsletter', clientGuid });

    enforceFormRateLimit(req, "newsletter", clientGuid, 5, 300);

    const parseResult = subscribeSchema.safeParse(await readJsonBody(req));
    if (!parseResult.success) {
        requestLogger.warn({ errors: parseResult.error.issues }, 'Validation failed');
        throw new BadRequestError('Please enter a valid email address');
    }

    if (parseResult.data.website) {
        requestLogger.info('Newsletter honeypot triggered');
        return NextResponse.json({ ok: true });
    }

    await subscriberService.subscribe(parseResult.data.email, parseResult.data.source, clientGuid);
    return NextResponse.json({ ok: true });
});

export const OPTIONS = publicTenantCorsPreflight;
