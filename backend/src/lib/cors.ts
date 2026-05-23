import { NextResponse } from "next/server";

type CorsConfig = {
    origin: string | null;
    methods: string;
    headers: string;
};

const ADMIN_CORS_CONFIG: CorsConfig = {
    origin: process.env.FRONTEND_URL || "http://localhost:8080",
    methods: "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    headers: "Content-Type, Authorization",
};

const PUBLIC_CORS_CONFIG: CorsConfig = {
    origin: null,
    methods: "GET,POST,OPTIONS",
    headers: "Content-Type, Authorization",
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
