import type { ReactNode } from "react";
import type { BlogComponent } from "./types";
import { ComponentPreview } from "./ComponentPreview";
import { collectStyledBlocks, compileStyles, pageStyle } from "./style";
import { resolveI18n, type PublicI18n } from "./i18n";
import { loadSettings } from "@/lib/public-page-loader";
import type { PublicChrome } from "@/lib/public-chrome";

interface PublicShellProps {
    chrome: PublicChrome;
    children: (i18n: PublicI18n) => ReactNode;
}

/** Header + generated content + footer, themed like the tenant's other pages. */
export const PublicShell = async ({ chrome, children }: PublicShellProps) => {
    const settings = await loadSettings();
    const i18n = resolveI18n(settings);
    const render = (items: BlogComponent[]) =>
        items.map((component, i) => (
            <ComponentPreview
                key={component.id}
                component={{ ...component, order: i }}
                dataContext={{ i18n }}
            />
        ));
    return (
        <main className="w-full" style={{ ...pageStyle(settings?.design), overflowX: "clip", minHeight: "100vh" }}>
            <style dangerouslySetInnerHTML={{ __html: compileStyles(settings?.design, collectStyledBlocks([...chrome.top, ...chrome.bottom])) }} />
            {render(chrome.top)}
            {children(i18n)}
            {render(chrome.bottom)}
        </main>
    );
};
