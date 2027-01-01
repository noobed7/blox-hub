import type { BlogComponent } from "./types";
import { ComponentPreview } from "./ComponentPreview";
import { collectStyledBlocks, compileStyles, pageStyle } from "./style";
import type { DataContext } from "./schema";
import { resolveI18n } from "./i18n";
import { loadSettings } from "@/lib/public-page-loader";

interface PublicPageProps {
    components: BlogComponent[];
    /** Page id used to wire live comments into any comments-section blocks. */
    pageId?: string;
    /** Collection entry id; scopes comments to that entry instead of the page. */
    entryId?: string;
    /** Data-binding context for collection templates (entry/category + queries). */
    dataContext?: DataContext;
}

/**
 * Renders a published page's stored component tree. The blog's design becomes
 * CSS variables on the wrapper and the block styles a stylesheet, both through
 * the module the builder also uses.
 */
export const PublicPage = async ({ components, pageId, entryId, dataContext }: PublicPageProps) => {
    const settings = await loadSettings();
    const i18n = resolveI18n(settings);
    const localizedContext: DataContext = { ...(dataContext ?? {}), i18n };
    const ordered = [...(components ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    return (
        <main className="w-full" style={{ ...pageStyle(settings?.design), overflowX: "clip" }}>
            {/* Values are validated by the compiler, so this cannot break out of the style element. */}
            <style dangerouslySetInnerHTML={{ __html: compileStyles(settings?.design, collectStyledBlocks(ordered)) }} />
            {ordered.map((component) => (
                <ComponentPreview
                    key={component.id}
                    component={component}
                    pageId={pageId}
                    entryId={entryId}
                    dataContext={localizedContext}
                />
            ))}
        </main>
    );
};
