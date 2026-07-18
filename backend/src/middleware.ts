import { NextRequest, NextResponse } from "next/server";
import { withAdminCorsHeaders } from "./lib/cors";

export function middleware(request: NextRequest) {
    const requestId = crypto.randomUUID();
    const { pathname } = request.nextUrl;

    // Admin CORS preflight. Next.js auto-answers OPTIONS (bypassing route
    // handlers) so it must be handled here for cross-origin admin requests.
    // Public routes resolve tenant-aware origins in their own handler, and
    // NextAuth manages its own responses.
    if (
        request.method === "OPTIONS" &&
        pathname.startsWith("/api/") &&
        !pathname.startsWith("/api/public/") &&
        !pathname.startsWith("/api/auth/")
    ) {
        return withAdminCorsHeaders(
            new NextResponse(null, { status: 204 }),
            requestId,
            request.headers.get("origin")
        );
    }

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-request-id", requestId);

    const response = NextResponse.next({
        request: { headers: requestHeaders },
    });

    response.headers.set("x-request-id", requestId);
    return response;
}

export const config = {
    matcher: ["/api/:path*"],
};
