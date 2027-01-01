import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PublicPage } from "@/render/PublicPage";
import type { BlogComponent } from "@/render/types";
import { loadPage, loadSettings } from "@/lib/public-page-loader";
import {
    buildDataContext,
    loadTemplatePage,
    resolvePublicRoute,
} from "@/lib/public-collection-loader";

// Public pages are tenant- and host-dependent, so never statically prerender.
export const dynamic = "force-dynamic";

// Conventional fallback when a tenant hasn't picked a homepage in settings.
const DEFAULT_HOME_SLUG = "home";

const isRoot = (slug?: string[]): boolean => !slug || slug.length === 0;

const resolveHomeSlug = async (): Promise<string> => {
    const settings = await loadSettings();
    return settings?.homeSlug?.trim() || DEFAULT_HOME_SLUG;
};

const readPageNum = (searchParams?: Record<string, string | string[] | undefined>): number => {
    const raw = searchParams?.page;
    const value = Array.isArray(raw) ? raw[0] : raw;
    return Math.max(1, Number(value) || 1);
};

type PageParams = {
    params: Promise<{ slug?: string[] }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: PageParams): Promise<Metadata> {
    const { slug } = await params;
    const settings = await loadSettings();
    const siteTitle = settings?.siteTitle;
    const withSite = (title: string) => (siteTitle ? `${title} · ${siteTitle}` : title);
    const fallback = { title: siteTitle ?? "Not found" } satisfies Metadata;

    let title: string | null = null;
    let description: string | null | undefined;

    if (isRoot(slug)) {
        const page = await loadPage(await resolveHomeSlug());
        if (!page) return fallback;
        title = page.title;
        description = page.description;
    } else {
        const route = await resolvePublicRoute(slug!, 1);
        if (route.kind === "notfound") return fallback;
        if (route.kind === "page") {
            const page = await loadTemplatePage(route.pageId);
            if (!page) return fallback;
            title = page.title;
            description = page.description;
        } else if (route.kind === "entry" && route.entry) {
            title = route.entry.title;
            description = route.entry.excerpt;
        } else if (route.kind === "category" && route.category) {
            title = route.category.name;
            description = route.category.description;
        } else {
            title = route.collection.namePlural;
        }
    }

    const finalTitle = withSite(title ?? siteTitle ?? "");
    const finalDescription = description ?? settings?.metaDescription ?? undefined;

    return {
        title: finalTitle,
        description: finalDescription,
        keywords: settings?.keywords ?? undefined,
        openGraph: { title: finalTitle, description: finalDescription, type: "article" },
        twitter: { card: "summary_large_image", title: finalTitle, description: finalDescription },
    };
}

export default async function PublicSlugPage({ params, searchParams }: PageParams) {
    const { slug } = await params;
    const sp = await searchParams;
    const pageNum = readPageNum(sp);

    // Root -> the tenant's configured homepage (a static published page).
    if (isRoot(slug)) {
        const page = await loadPage(await resolveHomeSlug());
        if (!page) notFound();
        const components = (page.content as unknown as BlogComponent[]) ?? [];
        // Resolve any collection-bound components (e.g. a recipe list on the
        // homepage). No "current" collection here, so only components with an
        // explicit collection binding are filled.
        const dataContext = await buildDataContext(components, {
            pageNum,
            implicitQuery: false,
        });
        return (
            <PublicPage
                components={components}
                theme={page.theme}
                pageId={page.id}
                dataContext={dataContext}
            />
        );
    }

    const route = await resolvePublicRoute(slug!, pageNum);

    if (route.kind === "notfound") {
        notFound();
    }

    // Static published page.
    if (route.kind === "page") {
        const page = await loadTemplatePage(route.pageId);
        if (!page) notFound();
        const components = (page.content as unknown as BlogComponent[]) ?? [];
        // Collection-bound components resolve here too, so collections are
        // reusable on any page — not just their assigned templates.
        const dataContext = await buildDataContext(components, {
            pageNum,
            implicitQuery: false,
        });
        return (
            <PublicPage
                components={components}
                theme={page.theme}
                pageId={page.id}
                dataContext={dataContext}
            />
        );
    }

    // Collection route (archive / category / entry) rendered via a template page.
    const template = await loadTemplatePage(route.templatePageId);
    if (!template) notFound();

    const components = (template.content as unknown as BlogComponent[]) ?? [];
    const dataContext = await buildDataContext(components, {
        collection: route.collection,
        category: route.category,
        entry: route.entry,
        pageNum,
        implicitQuery: route.kind === "archive" || route.kind === "category",
    });

    return (
        <PublicPage
            components={components}
            theme={template.theme}
            // Only entry pages get a comment thread (keyed per entry); archive
            // and category pages must not share one.
            pageId={route.kind === "entry" ? template.id : undefined}
            entryId={route.kind === "entry" ? route.entry?.id : undefined}
            dataContext={dataContext}
        />
    );
}
