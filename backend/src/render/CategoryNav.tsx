import { ChevronLeft } from "lucide-react";
import { t, type PublicI18n } from "./i18n";

export type CategoryLink = { name: string; url: string };

const chip = "inline-flex min-h-11 items-center gap-1 rounded-full bg-muted px-4 text-sm hover:bg-muted/80 break-words";

/** Way up from a subcategory page, and down from a category that has subcategories. */
export const CategoryNav = ({
    parent,
    subcategories,
    i18n,
}: {
    parent?: CategoryLink;
    subcategories: CategoryLink[];
    i18n: PublicI18n;
}) => (
    <nav
        aria-label={t(i18n, parent ? "parentCategory" : "subcategories")}
        className="flex flex-wrap justify-center gap-2 px-4 py-3 text-foreground"
    >
        {parent && (
            <a href={parent.url} className={chip}>
                <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                {parent.name}
            </a>
        )}
        {subcategories.map((c) => (
            <a key={c.url} href={c.url} className={chip}>
                {c.name}
            </a>
        ))}
    </nav>
);
