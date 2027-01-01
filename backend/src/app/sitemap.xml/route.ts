import { NextResponse } from "next/server";
import { loadSettings, resolveHostClient } from "@/lib/public-page-loader";
import { listSitemapEntries } from "@/lib/public-seo-data";
import { absoluteUrl, siteOrigin, xmlEscape } from "@/lib/seo";

export const dynamic = "force-dynamic";

const DEFAULT_HOME_SLUG = "home";

export async function GET() {
    const { host, clientGuid } = await resolveHostClient();
    if (!clientGuid) {
        return new NextResponse("Site not found", { status: 404 });
    }

    const origin = siteOrigin(host);
    const settings = await loadSettings();
    const homeSlug = settings?.homeSlug?.trim() || DEFAULT_HOME_SLUG;
    const entries = await listSitemapEntries(clientGuid, homeSlug);

    const seen = new Set<string>();
    const urls: string[] = [];
    const add = (path: string, lastmod?: Date | null) => {
        const loc = absoluteUrl(origin, path);
        if (seen.has(loc)) return;
        seen.add(loc);
        const lastmodTag = lastmod ? `<lastmod>${xmlEscape(lastmod.toISOString())}</lastmod>` : "";
        urls.push(`<url><loc>${xmlEscape(loc)}</loc>${lastmodTag}</url>`);
    };

    add("/");
    for (const entry of entries) add(entry.path, entry.lastmod);

    const body =
        `<?xml version="1.0" encoding="UTF-8"?>\n` +
        `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
        urls.join("\n") +
        `\n</urlset>\n`;

    return new NextResponse(body, {
        headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=0, s-maxage=300",
        },
    });
}
