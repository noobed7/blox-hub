import { NextRequest, NextResponse } from "next/server";

type CorsConfig = {
    origin: string | null;
    methods: string;
    headers: string;
    credentials: boolean;
};

const ADMIN_CORS_CONFIG: CorsConfig = {
    origin: process.env.FRONTEND_URL || "http://localhost:8080",
    methods: "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    headers: "Content-Type, Authorization",
    credentials: true,
};

const PUBLIC_CORS_CONFIG: CorsConfig = {
    origin: null,
    methods: "GET,POST,OPTIONS",
    headers: "Content-Type, Authorization",
    credentials: false,
};

const applyCorsHeaders = (
    response: NextResponse,
    config: CorsConfig,
    origin?: string
): void => {
    const corsOrigin = origin ?? config.origin;

    if (corsOrigin) {
        response.headers.set("Access-Control-Allow-Origin", corsOrigin);
        response.headers.set("Access-Control-Allow-Methods", config.methods);
        response.headers.set("Access-Control-Allow-Headers", config.headers);
        response.headers.set("Access-Control-Max-Age", "86400");

        // Required for cookie-based auth (fetch uses credentials: "include").
        if (config.credentials) {
            response.headers.set("Access-Control-Allow-Credentials", "true");
        }

        if (origin) {
            response.headers.append("Vary", "Origin");
        }
    }
};

export const withAdminCorsHeaders = (
    response: NextResponse,
    requestId?: string
): NextResponse => {
    applyCorsHeaders(response, ADMIN_CORS_CONFIG);
    
    if (requestId) {
        response.headers.set("x-request-id", requestId);
    }
    
    return response;
};

export const withPublicTenantCorsHeaders = (
    response: NextResponse,
    requestId: string,
    allowedOrigin?: string
): NextResponse => {
    if (allowedOrigin) {
        applyCorsHeaders(response, PUBLIC_CORS_CONFIG, allowedOrigin);
    }
    
    response.headers.set("x-request-id", requestId);
    return response;
};

export const withRequestIdHeader = (
    response: NextResponse,
    requestId: string
): NextResponse => {
    response.headers.set("x-request-id", requestId);
    return response;
};

/**
 * CORS preflight (OPTIONS) responder for admin routes.
 *
 * Next.js App Router auto-answers OPTIONS when a route doesn't export it, so
 * admin preflights are handled centrally in `middleware.ts`. This helper is
 * exported so routes can opt into per-route preflight handling if needed.
 */
export const adminCorsPreflight = (req: NextRequest): NextResponse =>
    withAdminCorsHeaders(
        new NextResponse(null, { status: 204 }),
        req.headers.get("x-request-id") ?? undefined
    );
