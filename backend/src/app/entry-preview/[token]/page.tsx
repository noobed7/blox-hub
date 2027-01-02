import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PublicPage } from "@/render/PublicPage";
import type { BlogComponent } from "@/render/types";
import { env } from "@/lib/config";
import { defaultCollectionLayout } from "@/lib/recipe-blog-layouts";
import { verifyPreviewToken } from "@/lib/preview-token";
import { resolveHostClient } from "@/lib/public-page-loader";
import { buildDataContext, loadTemplatePage } from "@/lib/public-collection-loader";
import { settingsService } from "@/services/settingsService";
import { collectionRepository } from "@/repository/collectionRepository";
import { entryRepository } from "@/repository/entryRepository";

/**
 * Owner-only preview of a single entry (draft or published) on the public
 * site. Access is granted solely by a signed, short-lived token bound to the
 * tenant + entry, so it works cross-origin without admin cookies. This route is
 * separate from the catch-all so it can never be reached via listings, search,
 * sitemap or the feed (those only query published entries).
 */
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ token: string }> };

export const metadata: Metadata = {
    title: "Preview",
    robots: { index: false, follow: false, nocache: true },
    referrer: "no-referrer",
};

const loadPreview = async (rawToken: string) => {
    const payload = verifyPreviewToken(decodeURIComponent(rawToken), env.AUTH_SECRET);
    if (!payload) return null;
    // The token is only valid on a host belonging to the tenant it was issued for.
    const { clientGuid } = await resolveHostClient();
    if (!clientGuid || clientGuid !== payload.c) return null;
    const entry = await entryRepository.getById(payload.e, clientGuid);
    if (!entry) return null;
    const collection = await collectionRepository.getById(entry.collectionId, clientGuid);
    if (!collection) return null;
    return { entry, collection, clientGuid };
};

export default async function EntryPreviewPage({ params }: Params) {
    const { token } = await params;
    const preview = await loadPreview(token);
    if (!preview) notFound();
    const { entry, collection, clientGuid } = preview;
    const { designDraft, siteTitle } = await settingsService.getSettings(clientGuid);

    const template = await loadTemplatePage(collection.singleTemplatePageId, true);
    // Same fallback as the live site: the built-in layout.
    const components = template
        ? ((template.content as unknown as BlogComponent[]) ?? [])
        : defaultCollectionLayout("entry", siteTitle || collection.namePlural);
    const dataContext = await buildDataContext(components, {
        collection,
        entry,
        pageNum: 1,
        implicitQuery: false,
    });

    return (
        <>
            <div
                role="status"
                style={{
                    position: "sticky",
                    top: 0,
                    zIndex: 1000,
                    padding: "8px 16px",
                    background: "#fef3c7",
                    color: "#78350f",
                    borderBottom: "1px solid #f59e0b",
                    fontSize: 14,
                    textAlign: "center",
                }}
            >
                <strong>Preview</strong>
                {entry.status === "published"
                    ? " of the saved version. This entry is live; this page is private and expires shortly."
                    : " of an unpublished draft. Only you can see this. Comments are disabled."}
            </div>
            {/* No pageId/entryId: comment blocks render nothing, so commenting is off. */}
            <PublicPage components={components} dataContext={dataContext} design={designDraft} />
        </>
    );
}
