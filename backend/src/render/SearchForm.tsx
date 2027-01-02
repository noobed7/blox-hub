import { Search } from "lucide-react";
import { t, type PublicI18n } from "./i18n";

/** Plain GET form (works without JavaScript; Enter submits). */
export const SearchForm = ({ i18n, defaultValue = "" }: { i18n: PublicI18n; defaultValue?: string }) => (
    <form action="/search" method="get" role="search" className="flex w-full max-w-xl gap-2">
        <div className="relative flex-1 min-w-0">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: "hsl(var(--foreground) / 0.5)" }} />
            <input
                type="search"
                name="q"
                defaultValue={defaultValue}
                maxLength={100}
                enterKeyHint="search"
                placeholder={t(i18n, "searchPlaceholder")}
                aria-label={t(i18n, "searchPlaceholder")}
                className="h-11 w-full rounded-md border bg-transparent pl-10 pr-3 text-base"
                style={{ borderColor: "hsl(var(--foreground) / 0.2)", color: "hsl(var(--foreground))" }}
            />
        </div>
        <button
            type="submit"
            className="h-11 shrink-0 rounded-md px-4 text-base font-medium"
            style={{ backgroundColor: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }}
        >
            {t(i18n, "searchButton")}
        </button>
    </form>
);
