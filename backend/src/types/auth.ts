import type { Session } from "next-auth";
import type { NextRequest, NextResponse } from "next/server";

export type BaseRouteContext<TParams = Record<string, string>> = {
    params: Promise<TParams>;
};

export type AuthedRouteContext<TParams = Record<string, string>> = BaseRouteContext<TParams> & {
    session: Session;
    clientGuid: string;
};

export type PublicHandler<TParams = Record<string, string>> = (
    req: NextRequest,
    context: BaseRouteContext<TParams>
) => Promise<NextResponse>;

export type AuthedHandler<TParams = Record<string, string>> = (
    req: NextRequest,
    context: AuthedRouteContext<TParams>
) => Promise<NextResponse>;