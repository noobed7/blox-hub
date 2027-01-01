import type { BlogComponent } from "./types";
import { ComponentPreview } from "./ComponentPreview";
import { themeToCssVars } from "./themes";
import type { DataContext } from "./schema";

interface PublicPageProps {
    components: BlogComponent[];
    theme?: string | null;
    /** Page id used to wire live comments into any comments-section blocks. */
    pageId?: string;
    /** Data-binding context for collection templates (entry/category + queries). */
    dataContext?: DataContext;
}

/**
 * Renders a published page's stored component tree. Theme presets are applied as
 * CSS variables on the wrapper (matching the builder), and the global tokens in
 * globals.css supply everything else. Hidden blocks are dropped by StyledBlock.
 */
export const PublicPage = ({ components, theme, pageId, dataContext }: PublicPageProps) => {
    const ordered = [...(components ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    return (
        <main
            className="w-full"
            style={{
                ...themeToCssVars(theme),
                backgroundColor: "hsl(var(--background))",
                color: "hsl(var(--foreground))",
                overflowX: "clip",
            }}
        >
            {ordered.map((component) => (
                <ComponentPreview
                    key={component.id}
                    component={component}
                    pageId={pageId}
                    dataContext={dataContext}
                />
            ))}
        </main>
    );
};
