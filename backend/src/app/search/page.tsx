import type { Metadata } from "next";
import { loadSettings, resolveHostClient } from "@/lib/public-page-loader";
import { loadPublicChrome } from "@/lib/public-chrome";
import { cleanSearchTerm, parseSearchPage, searchSite } from "@/lib/site-search";
import { PublicShell } from "@/render/PublicShell";
import { SearchResultsPage } from "@/render/SearchResultsPage";
import { resolveI18n, t } from "@/render/i18n";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
    const sp = await searchParams;
    const term = cleanSearchTerm(sp.q);
    const settings = await loadSettings();
    const i18n = resolveI18n(settings);
    const base = term ? `${t(i18n, "searchResultsFor")} “${term}”` : t(i18n, "searchPlaceholder").replace(/\.+$/, "");
    return {
        title: settings?.siteTitle ? `${base} · ${settings.siteTitle}` : base,
        robots: { index: false, follow: true },
    };
}

export default async function SearchPage({ searchParams }: Props) {
    const sp = await searchParams;
    const term = cleanSearchTerm(sp.q);
    const page = parseSearchPage(sp.page);
    const { clientGuid } = await resolveHostClient();
    const [chrome, result] = await Promise.all([
        loadPublicChrome(),
        clientGuid ? searchSite(clientGuid, term, page) : { hits: [], total: 0, pages: 0 },
    ]);
    return (
        <PublicShell chrome={chrome}>
            {(i18n) => <SearchResultsPage i18n={i18n} term={term} page={page} {...result} />}
        </PublicShell>
    );
}
