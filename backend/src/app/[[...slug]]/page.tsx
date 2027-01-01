import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PublicPage } from "@/render/PublicPage";
import type { BlogComponent } from "@/render/types";
import { loadPage, loadSettings } from "@/lib/public-page-loader";

// Public pages are tenant- and host-dependent, so never statically prerender.
export const dynamic = "force-dynamic";

// Conventional fallback when a tenant hasn't picked a homepage in settings.
const DEFAULT_HOME_SLUG = "home";

const isRoot = (slug?: string[]): boolean => !slug || slug.length === 0;

/**
 * Resolves the slug to render. The site root ("/") maps to the tenant's
 * configured homepage (settings.homeSlug), falling back to "home".
 */
const resolveTargetSlug = async (slug?: string[]): Promise<string> => {
    if (!isRoot(slug)) return slug!.join("/");
    const settings = await loadSettings();
    return settings?.homeSlug?.trim() || DEFAULT_HOME_SLUG;
};

type PageParams = { params: Promise<{ slug?: string[] }> };

export async function generateMetadata({ params }: PageParams): Promise<Metadata> {
    const { slug } = await params;
    const targetSlug = await resolveTargetSlug(slug);
    const [page, settings] = await Promise.all([loadPage(targetSlug), loadSettings()]);

    if (!page) {
        return { title: settings?.siteTitle ?? "Not found" };
    }

    const siteTitle = settings?.siteTitle;
    const title = siteTitle ? `${page.title} · ${siteTitle}` : page.title;
    const description = page.description ?? settings?.metaDescription ?? undefined;
    const keywords = settings?.keywords ?? undefined;

    return {
        title,
        description,
        keywords,
        openGraph: { title, description, type: "article" },
        twitter: { card: "summary_large_image", title, description },
    };
}

export default async function PublicSlugPage({ params }: PageParams) {
    const { slug } = await params;
    const targetSlug = await resolveTargetSlug(slug);
    const page = await loadPage(targetSlug);

    if (!page) {
        notFound();
    }

    return (
        <PublicPage
            components={(page.content as unknown as BlogComponent[]) ?? []}
            theme={page.theme}
            pageId={page.id}
        />
    );
}
