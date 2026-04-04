import type { Session } from "next-auth";
import type { NextRequest, NextResponse } from "next/server";

export type BaseRouteContext<TParams = Record<string, string>> = {
    params: Promise<TParams>;
};

export type AuthedRouteContext<TParams = Record<string, string>> = BaseRouteContext<TParams> & {
    session: Session;
    clientGuid: string;
};

export type PublicTenantRouteContext<TParams = Record<string, string>> = BaseRouteContext<TParams> & {
    clientGuid: string;
};

export type AuthedHandler<TParams = Record<string, string>> = (
    req: NextRequest,
    context: AuthedRouteContext<TParams>
) => Promise<NextResponse>;

export type PublicTenantHandler<TParams = Record<string, string>> = (
    req: NextRequest,
    context: PublicTenantRouteContext<TParams>
) => Promise<NextResponse>;