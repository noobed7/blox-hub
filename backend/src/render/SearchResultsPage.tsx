/* eslint-disable @next/next/no-img-element */
import { formatDate, t, type PublicI18n } from "./i18n";
import { SearchForm } from "./SearchForm";
import { SEARCH_MIN_LENGTH, searchHref, type SearchHit } from "@/lib/site-search";

interface Props {
    i18n: PublicI18n;
    term: string;
    page: number;
    hits: SearchHit[];
    total: number;
    pages: number;
}

const muted = { color: "hsl(var(--foreground) / 0.6)" };

const pageNumbers = (page: number, pages: number): number[] => {
    const set = new Set([1, pages, page - 1, page, page + 1]);
    return [...set].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
};

/** Server-rendered search results: cards (photo, title, excerpt, author, date) and numbered paging. */
export const SearchResultsPage = ({ i18n, term, page, hits, total, pages }: Props) => {
    const tooShort = [...term].length < SEARCH_MIN_LENGTH;
    return (
        <section className="mx-auto w-full max-w-5xl px-4 py-8 sm:py-12">
            <h1 className="mb-4 text-2xl font-bold sm:text-3xl break-words" style={{ fontFamily: "var(--font-heading, serif)" }}>
                {term && !tooShort ? `${t(i18n, "searchResultsFor")} “${term}”` : t(i18n, "searchPlaceholder").replace(/\.+$/, "")}
            </h1>
            <div className="mb-8">
                <SearchForm i18n={i18n} defaultValue={term} />
            </div>

            {tooShort ? (
                <p style={muted}>{t(i18n, term ? "searchShort" : "searchStart")}</p>
            ) : hits.length === 0 ? (
                <div>
                    <p className="text-lg font-medium">{t(i18n, "searchNothing")} “{term}”</p>
                    <p className="mt-1" style={muted}>{t(i18n, "searchNothingHint")}</p>
                </div>
            ) : (
                <>
                    <p className="mb-4 text-sm" style={muted}>{total}</p>
                    <ul className="grid list-none grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                        {hits.map((hit) => (
                            <li key={hit.url}>
                                <a href={hit.url} className="group block overflow-hidden rounded-lg border h-full" style={{ borderColor: "hsl(var(--foreground) / 0.12)" }}>
                                    {hit.image && (
                                        <img src={hit.image} alt={hit.title} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                                    )}
                                    <div className="p-4">
                                        <h2 className="text-lg font-semibold leading-snug group-hover:underline" style={{ fontFamily: "var(--font-heading, serif)" }}>{hit.title}</h2>
                                        {hit.excerpt && <p className="mt-2 line-clamp-3 text-sm" style={muted}>{hit.excerpt}</p>}
                                        {((hit.author ?? i18n.authorName) || hit.publishedOn) && (
                                            <p className="mt-3 text-xs" style={muted}>
                                                {(hit.author ?? i18n.authorName) && <span>{t(i18n, "searchBy")} {hit.author ?? i18n.authorName}</span>}
                                                {(hit.author ?? i18n.authorName) && hit.publishedOn && " · "}
                                                {hit.publishedOn && <time dateTime={hit.publishedOn.toISOString()}>{formatDate(hit.publishedOn, i18n)}</time>}
                                            </p>
                                        )}
                                    </div>
                                </a>
                            </li>
                        ))}
                    </ul>
                    {pages > 1 && (
                        <nav aria-label={t(i18n, "searchPage")} className="mt-10 flex flex-wrap items-center justify-center gap-2">
                            {page > 1 && (
                                <a href={searchHref(term, page - 1)} rel="prev" className="inline-flex h-11 items-center rounded-md border px-4" style={{ borderColor: "hsl(var(--foreground) / 0.2)" }}>
                                    {t(i18n, "searchPrevious")}
                                </a>
                            )}
                            {pageNumbers(page, pages).map((n, i, all) => (
                                <span key={n} className="contents">
                                    {i > 0 && n - all[i - 1] > 1 && <span aria-hidden>…</span>}
                                    <a
                                        href={searchHref(term, n)}
                                        aria-current={n === page ? "page" : undefined}
                                        className="inline-flex h-11 min-w-11 items-center justify-center rounded-md border px-3"
                                        style={n === page
                                            ? { backgroundColor: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))", borderColor: "transparent" }
                                            : { borderColor: "hsl(var(--foreground) / 0.2)" }}
                                    >
                                        {n}
                                    </a>
                                </span>
                            ))}
                            {page < pages && (
                                <a href={searchHref(term, page + 1)} rel="next" className="inline-flex h-11 items-center rounded-md border px-4" style={{ borderColor: "hsl(var(--foreground) / 0.2)" }}>
                                    {t(i18n, "searchNext")}
                                </a>
                            )}
                        </nav>
                    )}
                </>
            )}
        </section>
    );
};
