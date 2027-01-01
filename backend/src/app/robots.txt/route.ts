import { NextResponse } from "next/server";
import { resolveHostClient } from "@/lib/public-page-loader";
import { absoluteUrl, siteOrigin } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function GET() {
    const { host, clientGuid } = await resolveHostClient();
    if (!clientGuid) {
        return new NextResponse("Site not found", { status: 404 });
    }

    const origin = siteOrigin(host);
    const body = [
        "User-agent: *",
        "Allow: /",
        "Disallow: /api/",
        "",
        `Sitemap: ${absoluteUrl(origin, "/sitemap.xml")}`,
        "",
    ].join("\n");

    return new NextResponse(body, {
        headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "public, max-age=0, s-maxage=3600",
        },
    });
}
