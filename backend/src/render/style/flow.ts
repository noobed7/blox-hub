/**
 * "Use the space under the shorter column" of the two-column layout, shared by
 * the public page and the builder.
 *
 * CSS cannot tell which column is shorter, so a small script measures both.
 * The layout itself is then pure CSS: the shorter column is taken out of the
 * flow, and a float of its size keeps the longer column's content out of that
 * corner. Below it the content has the full width: text wraps around, cards
 * flow as inline blocks, and whole blocks take the width that is there.
 * The DOM, and with it the reading order, stays as it was.
 */
const LONG = "[data-bf-columns][data-bf-flow]>[data-bf-long]";

export const FLOW_CSS = [
    "[data-bf-columns][data-bf-flow]{display:block;position:relative}",
    "[data-bf-columns][data-bf-flow]>[data-bf-short]{position:absolute;top:0;z-index:1;width:var(--bf-short-w)}",
    "[data-bf-flow=left]>[data-bf-short]{left:0}",
    "[data-bf-flow=right]>[data-bf-short]{right:0}",
    `${LONG}{display:flow-root;width:100%}`,
    `${LONG}::before{content:"";width:var(--bf-keep-w);height:var(--bf-keep-h)}`,
    "[data-bf-flow=left]>[data-bf-long]::before{float:left}",
    "[data-bf-flow=right]>[data-bf-long]::before{float:right}",
    // The builder's column box.
    `${LONG} [data-bf-stack]{display:block}`,
    `${LONG} [data-bf-stack]>*{margin-bottom:0.5rem}`,
    `${LONG} [data-bf-add]{display:flex}`,
    `${LONG} [data-bf-wrap=box]{display:flow-root}`,
    // Text stays readable at full width.
    `${LONG} [data-bf-type=text-block] :is(p,ul,ol,blockquote){max-width:110ch}`,
    // Lists: each entry is already a row of its own.
    `${LONG} [data-bf-wrap=list]{display:block}`,
    `${LONG} [data-bf-wrap=list]>*+*{margin-top:var(--bf-flow-gap)}`,
    // Card grids: cards keep the width they had and fill each row that has room.
    `${LONG} [data-bf-wrap=cards]{display:block;text-align:center;padding-left:calc(1rem - var(--bf-flow-gap) / 2);padding-right:calc(1rem - var(--bf-flow-gap) / 2)}`,
    `${LONG} [data-bf-wrap=cards]>*{display:inline-block;vertical-align:top;text-align:start;width:var(--bf-flow-card);margin:0 calc(var(--bf-flow-gap) / 2) var(--bf-flow-gap)}`,
    // Beside the other column a row holds no more cards than was chosen.
    `${LONG} [data-bf-wrap=cards]>[data-bf-beside]{margin-left:var(--bf-flow-side);margin-right:var(--bf-flow-side)}`,
].join("\n");

/**
 * Keeps one `[data-bf-columns]` element laid out. Returns a function that undoes
 * it. Self-contained, because the public page inlines its source.
 */
export function flowColumns(layout: HTMLElement | null): () => void {
    if (!layout || typeof ResizeObserver === "undefined") return () => {};
    const cols = Array.from(layout.children).filter((c) => c.hasAttribute("data-bf-col")) as HTMLElement[];
    if (cols.length !== 2) return () => {};

    const reset = () => {
        layout.removeAttribute("data-bf-flow");
        cols.forEach((col) => {
            col.removeAttribute("data-bf-long");
            col.removeAttribute("data-bf-short");
            col.querySelectorAll("[data-bf-wrap]").forEach((el) => el.removeAttribute("data-bf-wrap"));
            col.querySelectorAll("[data-bf-beside]").forEach((el) => el.removeAttribute("data-bf-beside"));
        });
    };

    const apply = () => {
        // Measuring takes the layout apart; keep the page from jumping meanwhile.
        layout.style.minHeight = layout.offsetHeight + "px";
        reset();
        layout.style.alignItems = "flex-start";
        const side = getComputedStyle(layout).flexDirection === "row";
        const heights = cols.map((c) => c.offsetHeight);
        const short = heights[0] < heights[1] ? 0 : 1;
        const long = 1 - short;
        if (side && heights[long] - heights[short] > 40) {
            const shortCol = cols[short];
            const longCol = cols[long];
            const gap = parseFloat(getComputedStyle(layout).columnGap) || 0;
            const width = shortCol.getBoundingClientRect().width;
            const wraps: [HTMLElement, string][] = [];
            const capped: { block: HTMLElement; perRow: number; pitch: number }[] = [];
            longCol.querySelectorAll<HTMLElement>('[data-bf-part="root"][data-bf-type]').forEach((block) => {
                const type = block.getAttribute("data-bf-type") || "";
                const css = getComputedStyle(block);
                // A background or border would show underneath the other column.
                const boxed = css.backgroundColor !== "rgba(0, 0, 0, 0)" && css.backgroundColor !== "transparent"
                    || parseFloat(css.borderTopWidth) > 0;
                const cards = /^(recipe-grid|category-cards|image-gallery)$/.test(type);
                const card = block.firstElementChild as HTMLElement | null;
                if (cards && css.display === "grid" && card && !boxed) {
                    const size = card.getBoundingClientRect();
                    const w = Math.floor(size.width * 2) / 2;
                    const g = parseFloat(css.columnGap) || 0;
                    const row = block.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight) + g;
                    const perRow = Array.from(block.children).filter((c) => (c as HTMLElement).offsetTop === card.offsetTop).length;
                    if (Math.floor(row / (w + g)) > perRow) {
                        block.style.setProperty("--bf-flow-side", Math.floor((row / perRow - w) * 5) / 10 + "px");
                        capped.push({ block, perRow, pitch: size.height + g });
                    }
                    block.style.setProperty("--bf-flow-card", w + "px");
                    block.style.setProperty("--bf-flow-gap", g + "px");
                    wraps.push([block, "cards"]);
                } else if (type === "recipe-list" && !boxed) {
                    block.style.setProperty("--bf-flow-gap", (parseFloat(css.rowGap) || 0) + "px");
                    wraps.push([block, "list"]);
                } else if (css.display === "block" && (boxed || !/^(text-block|recipe-details|comments-section|ingredients-list|page-header|post-meta)$/.test(type))) {
                    wraps.push([block, "box"]);
                }
            });
            layout.style.setProperty("--bf-short-w", width + "px");
            layout.style.setProperty("--bf-keep-w", width + gap + "px");
            layout.style.setProperty("--bf-keep-h", heights[short] + "px");
            shortCol.setAttribute("data-bf-short", "");
            longCol.setAttribute("data-bf-long", "");
            wraps.forEach(([el, how]) => el.setAttribute("data-bf-wrap", how));
            layout.setAttribute("data-bf-flow", short === 0 ? "left" : "right");
            capped.forEach(({ block, perRow, pitch }) => {
                const room = heights[short] - (block.getBoundingClientRect().top - layout.getBoundingClientRect().top);
                const beside = Math.max(0, Math.ceil(room / pitch)) * perRow;
                Array.from(block.children).slice(0, beside).forEach((c) => c.setAttribute("data-bf-beside", ""));
            });
        }
        layout.style.alignItems = "";
        // An absolutely placed column does not stretch the layout by itself.
        layout.style.minHeight = layout.hasAttribute("data-bf-flow") ? heights[short] + "px" : "";
    };

    let frame = 0;
    const later = () => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(apply);
    };
    const resized = new ResizeObserver(later);
    const watch = () => {
        resized.disconnect();
        resized.observe(layout);
        cols.forEach((col) => Array.from(col.children).forEach((child) => resized.observe(child)));
    };
    const changed = new MutationObserver(() => {
        watch();
        later();
    });
    apply();
    watch();
    changed.observe(layout, { childList: true, subtree: true });
    return () => {
        cancelAnimationFrame(frame);
        resized.disconnect();
        changed.disconnect();
        reset();
        layout.style.minHeight = "";
    };
}

/**
 * For an inline <script> right after the layout element. Some compilers wrap
 * functions in a `__name` helper that their source then refers to.
 */
export const flowScript = `(function(){var __name=function(f){return f};(${flowColumns.toString()})(document.currentScript.previousElementSibling)})()`;
