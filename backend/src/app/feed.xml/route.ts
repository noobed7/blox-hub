import { NextResponse } from "next/server";
import { loadSettings, resolveHostClient } from "@/lib/public-page-loader";
import { listRecentFeedEntries } from "@/lib/public-seo-data";
import { absoluteUrl, rfc822, siteOrigin, xmlEscape } from "@/lib/seo";

export const dynamic = "force-dynamic";

const FEED_SIZE = 30;

export async function GET() {
    const { host, clientGuid } = await resolveHostClient();
    if (!clientGuid) {
        return new NextResponse("Site not found", { status: 404 });
    }

    const origin = siteOrigin(host);
    const settings = await loadSettings();
    const entries = await listRecentFeedEntries(clientGuid, FEED_SIZE);

    const title = settings?.siteTitle ?? host;
    const description = settings?.metaDescription ?? settings?.tagline ?? title;
    const selfUrl = absoluteUrl(origin, "/feed.xml");

    const items = entries.map((entry) => {
        const link = absoluteUrl(origin, entry.path);
        const parts = [
            `<title>${xmlEscape(entry.title)}</title>`,
            `<link>${xmlEscape(link)}</link>`,
            `<guid isPermaLink="true">${xmlEscape(link)}</guid>`,
        ];
        if (entry.excerpt) parts.push(`<description>${xmlEscape(entry.excerpt)}</description>`);
        if (entry.publishedOn) parts.push(`<pubDate>${rfc822(entry.publishedOn)}</pubDate>`);
        return `<item>${parts.join("")}</item>`;
    });

    const body =
        `<?xml version="1.0" encoding="UTF-8"?>\n` +
        `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n` +
        `<channel>\n` +
        `<title>${xmlEscape(title)}</title>\n` +
        `<link>${xmlEscape(absoluteUrl(origin, "/"))}</link>\n` +
        `<description>${xmlEscape(description)}</description>\n` +
        `<language>${xmlEscape(settings?.language ?? "en")}</language>\n` +
        `<atom:link href="${xmlEscape(selfUrl)}" rel="self" type="application/rss+xml"/>\n` +
        items.join("\n") +
        `\n</channel>\n</rss>\n`;

    return new NextResponse(body, {
        headers: {
            "Content-Type": "application/rss+xml; charset=utf-8",
            "Cache-Control": "public, max-age=0, s-maxage=300",
        },
    });
}
