import type { BlogComponent } from "@/render/types";
import { loadPage, loadSettings } from "@/lib/public-page-loader";
import { contactsLayout } from "@/lib/recipe-blog-layouts";

export interface PublicChrome {
    theme?: string | null;
    siteTitle: string;
    /** Announcement bar (if any) and header. */
    top: BlogComponent[];
    /** Newsletter (if the home page has one) and footer. */
    bottom: BlogComponent[];
}

/**
 * Header and footer for generated pages (search results, not found): lifted
 * from the tenant's home page so they match the rest of the site, otherwise
 * the default layout's header and footer.
 */
export const loadPublicChrome = async (): Promise<PublicChrome> => {
    const settings = await loadSettings();
    const siteTitle = settings?.siteTitle ?? "";
    const home = await loadPage(settings?.homeSlug?.trim() || "home");
    const fromHome = ((home?.content as unknown as BlogComponent[]) ?? [])
        .slice()
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const defaults = contactsLayout(siteTitle);
    const pick = (type: string): BlogComponent | undefined =>
        fromHome.find((c) => c.type === (type as BlogComponent["type"])) ??
        defaults.find((c) => c.type === (type as BlogComponent["type"]));
    const lifted = (type: string): BlogComponent[] => {
        const c = fromHome.find((x) => x.type === (type as BlogComponent["type"]));
        return c ? [c] : [];
    };
    const header = pick("header");
    const footer = pick("footer");
    return {
        theme: home?.theme,
        siteTitle,
        top: [...lifted("announcement-bar"), ...(header ? [header] : [])],
        bottom: [...lifted("newsletter"), ...(footer ? [footer] : [])],
    };
};
