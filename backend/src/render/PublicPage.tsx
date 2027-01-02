import type { BlogComponent } from "./types";
import { ComponentPreview } from "./ComponentPreview";
import { CategoryNav, type CategoryLink } from "./CategoryNav";
import { collectStyledBlocks, compileStyles, pageStyle } from "./style";
import type { DataContext } from "./schema";
import { resolveI18n } from "./i18n";
import { loadSettings } from "@/lib/public-page-loader";
import type { Design } from "./style";

interface PublicPageProps {
    components: BlogComponent[];
    /** Page id used to wire live comments into any comments-section blocks. */
    pageId?: string;
    /** Collection entry id; scopes comments to that entry instead of the page. */
    entryId?: string;
    /** Data-binding context for collection templates (entry/category + queries). */
    dataContext?: DataContext;
    /** Previews only: unpublished style changes to show instead of the live design. */
    design?: Design | null;
    /** Category pages only: the parent and subcategory links. */
    categoryLinks?: { parent?: CategoryLink; subcategories: CategoryLink[] };
}

/**
 * Renders a published page's stored component tree. The blog's design becomes
 * CSS variables on the wrapper and the block styles a stylesheet, both through
 * the module the builder also uses.
 */
export const PublicPage = async ({ components, pageId, entryId, dataContext, design: preview, categoryLinks }: PublicPageProps) => {
    const settings = await loadSettings();
    const design = preview ?? settings?.design;
    const i18n = resolveI18n(settings);
    const localizedContext: DataContext = { ...(dataContext ?? {}), i18n };
    const ordered = [...(components ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    const showLinks = categoryLinks && (categoryLinks.parent || categoryLinks.subcategories.length > 0);
    // Under the category's heading, else under the site header.
    const heading = ordered.findIndex((c) => c.type === "page-header" && c.props.fromCategory === true);
    const linksAt = heading >= 0 ? heading + 1 : ordered.findIndex((c) => c.type === "header") + 1;
    const blocks = ordered.map((component) => (
        <ComponentPreview
            key={component.id}
            component={component}
            pageId={pageId}
            entryId={entryId}
            dataContext={localizedContext}
        />
    ));
    if (showLinks) blocks.splice(linksAt, 0, <CategoryNav key="category-links" {...categoryLinks} i18n={i18n} />);

    return (
        <main className="w-full" style={{ ...pageStyle(design), overflowX: "clip" }}>
            {/* Values are validated by the compiler, so this cannot break out of the style element. */}
            <style dangerouslySetInnerHTML={{ __html: compileStyles(design, collectStyledBlocks(ordered)) }} />
            {blocks}
        </main>
    );
};
