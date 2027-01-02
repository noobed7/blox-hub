import { NextRequest, NextResponse } from "next/server";

type CorsConfig = {
    origin: string | null;
    methods: string;
    headers: string;
    credentials: boolean;
};

const ADMIN_CORS_CONFIG: CorsConfig = {
    origin: null,
    methods: "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    headers: "Content-Type, Authorization",
    credentials: true,
};

/**
 * Allow-list of admin origins, parsed from `FRONTEND_URL` (comma-separated).
 * Entries may contain a `*` wildcard to match Vercel preview URLs, e.g.
 * `https://*.vercel.app`. Because admin requests are credentialed we cannot use
 * `*` as the CORS origin — we must echo back the exact request origin, so this
 * list is used to decide whether a given origin is permitted.
 */
const ADMIN_ALLOWED_ORIGINS = (process.env.FRONTEND_URL || "http://localhost:8080")
    .split(",")
    .map((o) => o.trim().replace(/\/$/, ""))
    .filter(Boolean);

const matchesAllowedOrigin = (allowed: string, origin: string): boolean => {
    if (allowed === origin) return true;
    if (!allowed.includes("*")) return false;

    const pattern = allowed
        .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
        .replace(/\*/g, "[^.]+");
    return new RegExp(`^${pattern}$`).test(origin);
};

/**
 * Returns the request origin if it is allowed for the admin API, else null.
 * The exact origin is echoed back (required for credentialed CORS).
 */
export const resolveAdminOrigin = (
    requestOrigin: string | null | undefined
): string | null => {
    if (!requestOrigin) return null;
    const normalized = requestOrigin.replace(/\/$/, "");
    return ADMIN_ALLOWED_ORIGINS.some((allowed) => matchesAllowedOrigin(allowed, normalized))
        ? normalized
        : null;
};

const PUBLIC_CORS_CONFIG: CorsConfig = {
    origin: null,
    methods: "GET,POST,DELETE,OPTIONS",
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
    requestId?: string,
    requestOrigin?: string | null
): NextResponse => {
    const origin = resolveAdminOrigin(requestOrigin);
    if (origin) {
        applyCorsHeaders(response, ADMIN_CORS_CONFIG, origin);
    }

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
        req.headers.get("x-request-id") ?? undefined,
        req.headers.get("origin")
    );
