import { loadPublicChrome } from "@/lib/public-chrome";
import { PublicShell } from "@/render/PublicShell";
import { SearchForm } from "@/render/SearchForm";
import { loadSettings } from "@/lib/public-page-loader";
import { notFoundDocumentTitle, t } from "@/render/i18n";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
    return { title: notFoundDocumentTitle(await loadSettings()) };
}

/** Tenant-aware 404: the site's header and footer, a message and a search box. */
export default async function NotFound() {
    const chrome = await loadPublicChrome();
    return (
        <PublicShell chrome={chrome}>
            {(i18n) => (
                <section className="mx-auto flex w-full max-w-2xl flex-col items-center px-4 py-16 text-center sm:py-24">
                    <h1 className="text-3xl font-bold sm:text-4xl" style={{ fontFamily: "var(--font-heading, serif)" }}>
                        {t(i18n, "notFoundTitle")}
                    </h1>
                    <p className="mb-8 mt-3" style={{ color: "hsl(var(--foreground) / 0.6)" }}>
                        {t(i18n, "notFoundText")}
                    </p>
                    <SearchForm i18n={i18n} />
                    <a href="/" className="mt-8 inline-flex min-h-11 items-center underline">
                        {t(i18n, "backHome")}
                    </a>
                </section>
            )}
        </PublicShell>
    );
}
