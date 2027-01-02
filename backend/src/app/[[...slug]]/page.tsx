import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import { normalizeRecipe } from "@/types/recipe";
import { recipeSchemaFields } from "@/lib/recipe-format";
import { PublicPage } from "@/render/PublicPage";
import { contactsDocumentTitle, notFoundDocumentTitle, resolveI18n, t } from "@/render/i18n";
import type { BlogComponent } from "@/render/types";
import { loadPage, loadSettings, resolveHostClient } from "@/lib/public-page-loader";
import {
    buildDataContext,
    loadPageById,
    loadTemplatePage,
    resolvePublicRoute,
} from "@/lib/public-collection-loader";
import { resolveCategoryLinks } from "@/lib/public-query-results";
import { legacySearchRedirect, resolveLegacyRedirect, usesBuiltInContactPage } from "@/lib/legacy-redirects";
import {
    CONTACTS_SLUG,
    contactsLayout,
    defaultCollectionLayout,
} from "@/lib/recipe-blog-layouts";
import {
    absoluteImageUrl,
    absoluteUrl,
    buildRecipeJsonLd,
    serializeJsonLd,
    siteOrigin,
} from "@/lib/seo";

// Public pages are tenant- and host-dependent, so never statically prerender.
export const dynamic = "force-dynamic";

// Conventional fallback when a tenant hasn't picked a homepage in settings.
const DEFAULT_HOME_SLUG = "home";

// Collection slug used by the legacy WordPress importer for recipes.
const RECIPE_COLLECTION_SLUG = "recipe";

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

/** Absolute canonical URL. Paginated listings keep their ?page= so each page is self-canonical. */
const canonicalFor = (
    origin: string | null,
    path: string,
    pageNum: number,
    paginated: boolean
): string | undefined => {
    if (!origin) return undefined;
    const url = new URL(absoluteUrl(origin, path));
    if (paginated && pageNum > 1) url.searchParams.set("page", String(pageNum));
    return url.toString();
};

/** First usable absolute http(s) image from a list of candidate values. */
const firstImage = (origin: string | null, candidates: unknown[]): string | undefined => {
    if (!origin) return undefined;
    for (const candidate of candidates) {
        const url = absoluteImageUrl(origin, candidate);
        if (url) return url;
    }
    return undefined;
};

type PageParams = {
    params: Promise<{ slug?: string[] }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params, searchParams }: PageParams): Promise<Metadata> {
    const { slug } = await params;
    const pageNum = readPageNum(await searchParams);
    const settings = await loadSettings();
    const siteTitle = settings?.siteTitle;
    const withSite = (title: string) => (siteTitle ? `${title} · ${siteTitle}` : title);
    const fallback = { title: notFoundDocumentTitle(settings) } satisfies Metadata;

    const { host, clientGuid } = await resolveHostClient();
    const origin = clientGuid ? siteOrigin(host) : null;

    let title: string | null = null;
    let description: string | null | undefined;
    let canonical: string | undefined;
    let image: string | undefined;
    let ogType: "article" | "website" = "website";

    if (isRoot(slug)) {
        const page = await loadPage(await resolveHomeSlug());
        if (!page) return fallback;
        title = page.title;
        description = page.description;
        canonical = canonicalFor(origin, "/", pageNum, true);
    } else {
        const route = await resolvePublicRoute(slug!, 1);
        if (route.kind === "notfound") {
            const builtInContacts =
                slug!.join("/") === CONTACTS_SLUG &&
                clientGuid &&
                (await usesBuiltInContactPage(clientGuid));
            return builtInContacts
                ? {
                      title: contactsDocumentTitle(settings),
                      alternates: origin
                          ? { canonical: absoluteUrl(origin, `/${CONTACTS_SLUG}`) }
                          : undefined,
                  }
                : fallback;
        }
        if (route.kind === "page") {
            const page = await loadPageById(route.pageId);
            if (!page) return fallback;
            title = page.title;
            description = page.description;
            canonical = canonicalFor(origin, `/${slug!.join("/")}`, 1, false);
        } else if (route.kind === "entry" && route.entry) {
            title = route.entry.title;
            description = route.entry.excerpt;
            ogType = "article";
            const data = (route.entry.data as Record<string, unknown>) ?? {};
            image = firstImage(origin, [data.image, data.picture]);
            canonical = canonicalFor(
                origin,
                `/${route.collection.basePath}/${route.entry.slug}`,
                1,
                false
            );
        } else if (route.kind === "category" && route.category) {
            title = route.category.name;
            description = route.category.description;
            image = firstImage(origin, [route.category.image]);
            canonical = canonicalFor(
                origin,
                `/${route.collection.basePath}/${route.collection.categoryBasePath}/${route.category.slug}`,
                pageNum,
                true
            );
        } else {
            title = route.collection.namePlural;
            canonical = canonicalFor(origin, `/${route.collection.basePath}`, pageNum, true);
        }
    }

    const finalTitle = withSite(title ?? siteTitle ?? "");
    const finalDescription = description ?? settings?.metaDescription ?? undefined;

    return {
        title: finalTitle,
        description: finalDescription,
        keywords: settings?.keywords ?? undefined,
        alternates: canonical ? { canonical } : undefined,
        openGraph: {
            title: finalTitle,
            description: finalDescription,
            type: ogType,
            url: canonical,
            images: image ? [{ url: image }] : undefined,
        },
        twitter: {
            card: image ? "summary_large_image" : "summary",
            title: finalTitle,
            description: finalDescription,
            images: image ? [image] : undefined,
        },
    };
}

export default async function PublicSlugPage({ params, searchParams }: PageParams) {
    const { slug } = await params;
    const sp = await searchParams;
    const pageNum = readPageNum(sp);

    // Root -> the tenant's configured homepage (a static published page).
    if (isRoot(slug)) {
        // Old WordPress search address /?s=word.
        const searchTarget = legacySearchRedirect(sp.s, sp.paged ?? sp.page);
        if (searchTarget) permanentRedirect(searchTarget);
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
                pageId={page.id}
                dataContext={dataContext}
            />
        );
    }

    const route = await resolvePublicRoute(slug!, pageNum);

    if (route.kind === "notfound") {
        // Old WordPress URLs (/YYYY/MM/slug/, /category/x/, /page/n/, /feed/) are
        // matched by slug inside this tenant and permanently redirected.
        const { clientGuid } = await resolveHostClient();
        if (
            clientGuid &&
            slug!.join("/") === CONTACTS_SLUG &&
            (await usesBuiltInContactPage(clientGuid))
        ) {
            const settings = await loadSettings();
            const i18n = resolveI18n(settings);
            return (
                <PublicPage
                    components={contactsLayout(settings?.siteTitle ?? "", {
                        heading: t(i18n, "contactsTitle"),
                        formTitle: t(i18n, "contactFormTitle"),
                        formSubtitle: t(i18n, "contactFormSubtitle"),
                        formButton: t(i18n, "contactFormButton"),
                    })}
                />
            );
        }
        const legacyTarget = clientGuid ? await resolveLegacyRedirect(clientGuid, slug!) : null;
        if (legacyTarget) permanentRedirect(legacyTarget);
        notFound();
    }

    // Static published page.
    if (route.kind === "page") {
        const page = await loadPageById(route.pageId);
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
                pageId={page.id}
                dataContext={dataContext}
            />
        );
    }

    // Collection route (archive / category / entry) rendered via a template page.
    // With no template assigned (or a deleted or never published one), fall back
    // to the built-in layout so collection URLs never 404.
    const template = await loadTemplatePage(route.templatePageId);
    const components: BlogComponent[] = template
        ? ((template.content as unknown as BlogComponent[]) ?? [])
        : defaultCollectionLayout(
              route.kind,
              (await loadSettings())?.siteTitle || route.collection.namePlural
          );
    const dataContext = await buildDataContext(components, {
        collection: route.collection,
        category: route.category,
        entry: route.entry,
        pageNum,
        implicitQuery: route.kind === "archive" || route.kind === "category",
    });

    // Recipe structured data for entry pages (values are escaped by serializeJsonLd).
    let recipeJsonLd: Record<string, unknown> | null = null;
    if (route.kind === "entry" && route.entry && dataContext.entry) {
        const { host, clientGuid } = await resolveHostClient();
        const origin = clientGuid ? siteOrigin(host) : null;
        const data = (route.entry.data as Record<string, unknown>) ?? {};
        const structured = normalizeRecipe(data.recipe);
        if (origin && (route.collection.slug === RECIPE_COLLECTION_SLUG || structured)) {
            recipeJsonLd = buildRecipeJsonLd({
                url: absoluteUrl(origin, dataContext.entry.url),
                name: route.entry.title,
                description: route.entry.excerpt,
                image: firstImage(origin, [data.image, data.picture]) ?? null,
                datePublished: route.entry.publishedOn?.toISOString() ?? null,
                dateModified: route.entry.editedOn?.toISOString() ?? null,
                categories: dataContext.entry.categories.map((c) => c.name),
                structured: structured ? recipeSchemaFields(structured) : undefined,
            });
        }
    }

    const { clientGuid } = await resolveHostClient();
    const categoryLinks =
        clientGuid && route.kind === "category" && route.category
            ? await resolveCategoryLinks(clientGuid, route.collection, route.category)
            : undefined;

    return (
        <>
            {recipeJsonLd && (
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{ __html: serializeJsonLd(recipeJsonLd) }}
                />
            )}
            <PublicPage
                components={components}
                // Only entry pages get a comment thread (keyed per entry); archive
                // and category pages must not share one.
                pageId={route.kind === "entry" ? (route.templatePageId ?? undefined) : undefined}
                entryId={route.kind === "entry" ? route.entry?.id : undefined}
                dataContext={dataContext}
                categoryLinks={categoryLinks}
            />
        </>
    );
}
