import { apiHandler } from "@/lib/api-middleware";
import { BadRequestError } from "@/lib/errors";
import { getRequestLogger } from "@/lib/logger";
import { domainService } from "@/services/domainService";
import { AuthedRouteContext } from "@/types/auth";
import { createDomainSchema } from "@/types/domain";
import { NextRequest, NextResponse } from "next/server";

export const GET = apiHandler(async (
    req: NextRequest,
    { clientGuid }: AuthedRouteContext
): Promise<NextResponse> => {
    const requestLogger = getRequestLogger(req, {
        endpoint: '/api/domains',
        clientGuid
    });

    requestLogger.info('Listing domains');
    const domains = await domainService.listDomains(clientGuid);
    return NextResponse.json(domains);
});

export const POST = apiHandler(async (
    req: NextRequest,
    { clientGuid }: AuthedRouteContext
): Promise<NextResponse> => {
    const requestLogger = getRequestLogger(req, {
        endpoint: '/api/domains',
        clientGuid
    });

    const body = await req.json();
    const parseResult = createDomainSchema.safeParse(body);
    if (!parseResult.success) {
        requestLogger.warn({ errors: parseResult.error.issues }, 'Validation failed');
        throw new BadRequestError('Invalid request body');
    }

    requestLogger.info({ domain: parseResult.data.domain }, 'Creating domain');
    const domain = await domainService.createDomain(parseResult.data, clientGuid);

    return NextResponse.json(domain, { status: 201 });
});
