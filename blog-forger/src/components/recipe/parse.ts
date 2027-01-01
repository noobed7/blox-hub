/**
 * Pure helpers for the recipe editor: splitting pasted text and converting old
 * (WordPress-era) entries into the structured recipe. No React, no network.
 * Old HTML is only ever parsed with DOMParser into an inert document and read
 * as text: scripts never run and nothing is injected into the page.
 */
import {
    emptyRecipe,
    type Recipe,
    type RecipeIngredientGroup,
    type RecipeStep,
    type RecipeStepGroup,
} from "@/lib/recipe";

// ---------------------------------------------------------------- headings

export type Section = "ingredients" | "steps" | "notes";

const HEADINGS: Record<Section, string[]> = {
    ingredients: [
        "продукти",
        "нужните продукти",
        "необходими продукти",
        "необходимите продукти",
        "съставки",
        "ingredients",
        "you will need",
    ],
    steps: [
        "приготвяне",
        "начин на приготвяне",
        "начин на приготвене",
        "изпълнение",
        "метод",
        "method",
        "directions",
        "instructions",
        "steps",
        "preparation",
        "how to make it",
    ],
    notes: ["бележки", "бележка", "съвети", "съвет", "notes", "note", "tips", "tip"],
};

const normalizeHeading = (line: string): string =>
    line
        .toLowerCase()
        .replace(/[#*_>:\-–—.!]/g, " ")
        .replace(/\s+/g, " ")
        .trim();

/** The section a line names (a heading on its own line), or null. */
export const headingSection = (line: string): Section | null => {
    const h = normalizeHeading(line);
    if (!h || h.length > 40) return null;
    for (const section of Object.keys(HEADINGS) as Section[]) {
        if (HEADINGS[section].includes(h)) return section;
    }
    return null;
};

// ------------------------------------------------------------ text helpers

const BULLET = /^\s*(?:[-–—•·*▪►✓✔]|\d+[.)])\s+/;
const NUMBERED = /^\s*\d+\s*[.)]\s+/;

/** Lines of pasted text: trimmed, blanks dropped, list bullets removed. */
export const splitLines = (text: string): string[] =>
    text
        .split(/\r?\n/)
        .map((l) => l.replace(BULLET, "").trim())
        .filter(Boolean);

/** Ingredient lines: like splitLines, but "2 яйца" style quantities are kept. */
export const splitIngredientLines = (text: string): string[] =>
    text
        .split(/\r?\n/)
        .map((l) => l.replace(/^\s*(?:[-–—•·*▪►✓✔])\s+/, "").trim())
        .filter(Boolean);

/**
 * Step texts from pasted text. Blank-line separated paragraphs are one step
 * each; without blank lines every line is a step. "1." numbering is removed.
 */
export const splitSteps = (text: string): string[] => {
    const cleaned = text.replace(/\r\n?/g, "\n").trim();
    if (!cleaned) return [];
    const paragraphs = cleaned.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    const singleParagraph = paragraphs.length === 1;
    const blocks: string[] = [];
    for (const p of paragraphs) {
        const lines = p.split("\n").map((l) => l.trim()).filter(Boolean);
        if (lines.some((l) => NUMBERED.test(l))) {
            // Each numbered line starts a step; other lines continue the previous one.
            for (const l of lines) {
                if (NUMBERED.test(l) || !blocks.length) blocks.push(l);
                else blocks[blocks.length - 1] += ` ${l}`;
            }
        } else if (singleParagraph) {
            blocks.push(...lines);
        } else {
            blocks.push(lines.join(" "));
        }
    }
    return blocks
        .map((b) => b.replace(NUMBERED, "").replace(/^\s*[-–—•·*]\s+/, "").trim())
        .filter(Boolean);
};

export interface SplitRecipeText {
    intro: string;
    ingredients: string[];
    steps: string[];
    notes: string;
    /** True when at least one heading was recognised. */
    foundHeadings: boolean;
}

/** Splits a whole pasted recipe into intro / ingredients / steps / notes. */
export const splitRecipeText = (text: string): SplitRecipeText => {
    const buckets: Record<"intro" | Section, string[]> = {
        intro: [],
        ingredients: [],
        steps: [],
        notes: [],
    };
    let current: "intro" | Section = "intro";
    let foundHeadings = false;
    for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
        const section = headingSection(raw);
        if (section) {
            current = section;
            foundHeadings = true;
            continue;
        }
        buckets[current].push(raw);
    }
    const join = (lines: string[]) => lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    return {
        intro: join(buckets.intro),
        ingredients: splitIngredientLines(buckets.ingredients.join("\n")),
        steps: splitSteps(buckets.steps.join("\n")),
        notes: join(buckets.notes),
        foundHeadings,
    };
};

/**
 * Adds split text to a recipe without replacing anything already there:
 * intro/notes are appended as new paragraphs, ingredients and steps are
 * appended to the last group (a group is created only if there is none).
 */
export const mergeSplitIntoRecipe = (
    recipe: Recipe,
    split: Pick<SplitRecipeText, "intro" | "ingredients" | "steps" | "notes">
): Recipe => {
    const append = (a: string, b: string) =>
        b.trim() ? (a.trim() ? `${a.trim()}\n\n${b.trim()}` : b.trim()) : a;
    const ingredientGroups: RecipeIngredientGroup[] = recipe.ingredientGroups.map((g) => ({
        ...g,
        items: [...g.items],
    }));
    if (split.ingredients.length) {
        if (!ingredientGroups.length) ingredientGroups.push({ title: "", items: [] });
        const last = ingredientGroups[ingredientGroups.length - 1];
        last.items = [...last.items.filter((i) => i.trim()), ...split.ingredients];
    }
    const stepGroups: RecipeStepGroup[] = recipe.stepGroups.map((g) => ({
        ...g,
        steps: [...g.steps],
    }));
    if (split.steps.length) {
        if (!stepGroups.length) stepGroups.push({ title: "", steps: [] });
        const last = stepGroups[stepGroups.length - 1];
        last.steps = [
            ...last.steps.filter((s) => s.text.trim() || s.image),
            ...split.steps.map((text): RecipeStep => ({ text })),
        ];
    }
    return {
        ...recipe,
        intro: append(recipe.intro, split.intro),
        notes: append(recipe.notes, split.notes),
        ingredientGroups,
        stepGroups,
    };
};

// ---------------------------------------------------------------- old data

/** "30 мин", "1 час", "1 ч 30 мин", "1:30", "45" -> minutes, or null. */
export const parseMinutes = (value: unknown): number | null => {
    if (typeof value === "number") return Number.isFinite(value) && value > 0 ? Math.round(value) : null;
    if (typeof value !== "string") return null;
    const s = value.toLowerCase().replace(/,/g, ".").trim();
    if (!s) return null;
    const clock = s.match(/^(\d{1,2}):(\d{2})$/);
    if (clock) return Number(clock[1]) * 60 + Number(clock[2]) || null;
    let total = 0;
    let matched = false;
    const hours = s.match(/(\d+(?:\.\d+)?)\s*(?:часа|часове|час|ч\b|h|hr|hours?)/);
    if (hours) {
        total += Math.round(parseFloat(hours[1]) * 60);
        matched = true;
    } else if (/\bпо?лови?н час|половин час/.test(s)) {
        total += 30;
        matched = true;
    } else if (/(^|\s)час(\s|$)/.test(s)) {
        total += 60;
        matched = true;
    }
    const mins = s.match(/(\d+)\s*(?:минути|минута|мин\.?|м\b|min|minutes?)/);
    if (mins) {
        total += Number(mins[1]);
        matched = true;
    }
    if (!matched && /^\d+$/.test(s)) return Number(s) || null;
    return matched && total > 0 ? total : null;
};

const YT = /(?:youtube\.com\/(?:embed\/|watch\?v=|shorts\/)|youtu\.be\/|youtube-nocookie\.com\/embed\/)([\w-]{11})/i;

/** A canonical watch URL for a YouTube link/embed src, or null. */
export const youtubeWatchUrl = (src: string): string | null => {
    const m = src.match(YT);
    return m ? `https://www.youtube.com/watch?v=${m[1]}` : null;
};

/** URL without query/hash and without WordPress "-300x200" size suffix. */
const imageKey = (url: string): string =>
    url
        .split(/[?#]/)[0]
        .replace(/-\d+x\d+(?=\.\w+$)/, "")
        .replace(/-scaled(?=\.\w+$)/, "")
        .toLowerCase();

export const isSameImage = (a: string, b: string): boolean =>
    Boolean(a) && Boolean(b) && (a === b || imageKey(a) === imageKey(b));

type Block =
    | { kind: "text"; text: string; italic: boolean; heading: boolean }
    | { kind: "list"; items: string[] }
    | { kind: "img"; src: string }
    | { kind: "video"; url: string };

const textOf = (el: Element): string => {
    // Read text only; <br> becomes a newline. Never touches innerHTML.
    const parts: string[] = [];
    const walk = (node: Node) => {
        node.childNodes.forEach((n) => {
            if (n.nodeType === 3) parts.push(n.textContent ?? "");
            else if (n.nodeType === 1) {
                const tag = (n as Element).tagName.toLowerCase();
                if (tag === "script" || tag === "style") return;
                if (tag === "br") parts.push("\n");
                else walk(n);
            }
        });
    };
    walk(el);
    return parts.join("").replace(/[ \t\u00a0]+/g, " ").replace(/ ?\n ?/g, "\n").trim();
};

const isItalicOnly = (el: Element): boolean => {
    const whole = textOf(el);
    if (!whole) return false;
    const italics = Array.from(el.querySelectorAll("em, i"))
        .filter((e) => !e.parentElement?.closest("em, i"))
        .map(textOf)
        .join("");
    return italics.replace(/\s+/g, "") === whole.replace(/\s+/g, "");
};

const collectBlocks = (root: Element, out: Block[]): void => {
    for (const el of Array.from(root.children)) {
        const tag = el.tagName.toLowerCase();
        if (tag === "script" || tag === "style") continue;
        if (tag === "iframe") {
            const url = youtubeWatchUrl(el.getAttribute("src") ?? "");
            if (url) out.push({ kind: "video", url });
            continue;
        }
        if (tag === "img") {
            const src = el.getAttribute("src") ?? "";
            if (src) out.push({ kind: "img", src });
            continue;
        }
        if (tag === "ul" || tag === "ol") {
            const items = Array.from(el.querySelectorAll(":scope > li")).map(textOf).filter(Boolean);
            if (items.length) out.push({ kind: "list", items });
            continue;
        }
        if (tag === "figure" || tag === "div" || tag === "section" || tag === "blockquote") {
            // Containers: descend, then also catch bare YouTube links in embeds.
            const before = out.length;
            collectBlocks(el, out);
            if (out.length === before) {
                const text = textOf(el);
                const url = youtubeWatchUrl(text) ?? youtubeWatchUrl(el.querySelector("a")?.getAttribute("href") ?? "");
                if (url && tag === "figure") out.push({ kind: "video", url });
                else if (text && tag !== "figure") {
                    out.push({ kind: "text", text, italic: isItalicOnly(el), heading: false });
                }
            }
            continue;
        }
        // Paragraphs and headings. Images inside a paragraph are pulled out.
        const imgs = Array.from(el.querySelectorAll("img"));
        const iframes = Array.from(el.querySelectorAll("iframe"));
        const text = textOf(el);
        if (text) {
            const url = youtubeWatchUrl(text);
            if (url && text.replace(YT, "").replace(/https?:\/\/\S*/g, "").trim() === "" && /^https?:\/\//.test(text)) {
                out.push({ kind: "video", url });
            } else {
                out.push({
                    kind: "text",
                    text,
                    italic: tag === "p" && isItalicOnly(el),
                    heading: /^h[1-6]$/.test(tag),
                });
            }
        }
        for (const img of imgs) {
            const src = img.getAttribute("src") ?? "";
            if (src) out.push({ kind: "img", src });
        }
        for (const f of iframes) {
            const url = youtubeWatchUrl(f.getAttribute("src") ?? "");
            if (url) out.push({ kind: "video", url });
        }
    }
};

/** Reads WordPress block HTML into flat blocks (exported for tests). */
export const htmlToBlocks = (html: string): Block[] => {
    if (!html.trim() || typeof DOMParser === "undefined") return [];
    const doc = new DOMParser().parseFromString(html, "text/html");
    const out: Block[] = [];
    collectBlocks(doc.body, out);
    return out;
};

export interface LegacyData {
    body?: unknown;
    ingredients?: unknown;
    prepTime?: unknown;
    servings?: unknown;
    image?: unknown;
}

const asString = (v: unknown): string =>
    typeof v === "string" ? v : typeof v === "number" ? String(v) : "";

/** A full sentence or paragraph, as opposed to an ingredient line. */
const looksLikeProse = (text: string): boolean =>
    text.length > 160 || (text.length > 90 && /[.!?](\s|$)/.test(text));

const LIST_LABEL = /^(нужни|необходими)\S*\s+продукти/i;

/** Lines such as "за крема:" start a named group instead of being ingredients. */
const groupIngredients = (items: string[]) => {
    const groups: { title: string; items: string[] }[] = [{ title: "", items: [] }];
    for (const item of items) {
        if (item.length <= 80 && (item.endsWith(":") || LIST_LABEL.test(item))) {
            const title = item.replace(LIST_LABEL, "").replace(/:$/, "").trim();
            groups.push({ title, items: [] });
        } else {
            groups[groups.length - 1].items.push(item);
        }
    }
    return groups.filter((g) => g.items.length);
};

/**
 * Converts an old entry's fields into a recipe to pre-fill the editor with.
 * Null when the old fields hold nothing usable. The caller keeps the old
 * fields untouched.
 */
export const legacyToRecipe = (data: LegacyData): Recipe | null => {
    const cover = asString(data.image);
    const recipe = emptyRecipe();

    const structuredIngredients = (Array.isArray(data.ingredients) ? data.ingredients : [])
        .map((i) =>
            typeof i === "string"
                ? i
                : i && typeof i === "object"
                  ? asString((i as Record<string, unknown>).text)
                  : ""
        )
        .map((i) => i.trim())
        .filter(Boolean);

    const blocks = htmlToBlocks(asString(data.body));
    const plain = (t: string) => t.toLowerCase().replace(/\s+/g, "");
    const known = new Set(structuredIngredients.map(plain));

    const intro: string[] = [];
    const bodyIngredients: string[] = [];
    const steps: RecipeStep[] = [];
    const notes: string[] = [];
    const photos: string[] = [];
    let section: "intro" | Section = "intro";
    let italicMode: boolean | null = null; // decided by the first text after the ingredients heading
    let sawHeading = false;

    const addPhoto = (src: string) => {
        if (isSameImage(src, cover)) return;
        if (photos.some((p) => isSameImage(p, src))) return;
        if (steps.some((s) => s.image && isSameImage(s.image, src))) return;
        photos.push(src);
    };
    const addStep = (text: string) => {
        const clean = text.replace(NUMBERED, "").trim();
        if (clean) steps.push({ text: clean });
    };

    for (const block of blocks) {
        if (block.kind === "video") {
            if (!recipe.videoUrl) recipe.videoUrl = block.url;
            continue;
        }
        if (block.kind === "img") {
            if (section === "steps" && steps.length && !steps[steps.length - 1].image && !isSameImage(block.src, cover)) {
                if (!photos.some((p) => isSameImage(p, block.src))) steps[steps.length - 1].image = block.src;
            } else {
                addPhoto(block.src);
            }
            continue;
        }
        if (block.kind === "list") {
            if (section === "ingredients") bodyIngredients.push(...block.items);
            else if (section === "steps" || (section === "intro" && sawHeading)) block.items.forEach(addStep);
            else if (section === "notes") notes.push(block.items.map((i) => `- ${i}`).join("\n"));
            else intro.push(block.items.map((i) => `- ${i}`).join("\n"));
            continue;
        }
        // text
        const heading = headingSection(block.text);
        if (heading) {
            section = heading;
            sawHeading = true;
            italicMode = null;
            continue;
        }
        if (section === "ingredients") {
            if (italicMode === null) italicMode = block.italic;
            if (italicMode && !block.italic) {
                // First plain paragraph after italic ingredients starts the method.
                section = "steps";
                splitSteps(block.text).forEach(addStep);
                continue;
            }
            const lines = splitIngredientLines(block.text);
            // The importer moved the ingredients out of the body, so anything
            // else found under their heading is already the method.
            const isMethod = known.size
                ? !lines.every((l) => known.has(plain(l))) &&
                  (looksLikeProse(block.text) || /[.!?…]$/.test(block.text))
                : looksLikeProse(block.text);
            if (isMethod) {
                section = "steps";
                splitSteps(block.text).forEach(addStep);
                continue;
            }
            bodyIngredients.push(...lines);
        } else if (section === "steps") {
            splitSteps(block.text).forEach(addStep);
        } else if (section === "notes") {
            notes.push(block.text);
        } else {
            intro.push(block.text);
        }
    }

    // No headings at all: the body is prose, treat everything after the first
    // paragraph as method only when ingredients came from the structured field.
    if (!sawHeading && structuredIngredients.length && intro.length > 1) {
        const [first, ...rest] = intro;
        intro.length = 0;
        intro.push(first);
        rest.forEach((t) => splitSteps(t).forEach(addStep));
    }

    recipe.intro = intro.join("\n\n").trim();
    recipe.notes = notes.join("\n\n").trim();
    recipe.photos = photos;

    const items = structuredIngredients.length ? structuredIngredients : bodyIngredients;
    recipe.ingredientGroups = groupIngredients(items);
    if (steps.length) recipe.stepGroups = [{ title: "", steps }];

    recipe.prepMinutes = parseMinutes(data.prepTime);
    recipe.servings = asString(data.servings).trim();

    const hasContent =
        recipe.intro ||
        recipe.notes ||
        recipe.videoUrl ||
        recipe.servings ||
        recipe.prepMinutes ||
        recipe.photos.length ||
        recipe.ingredientGroups.length ||
        recipe.stepGroups.length;
    return hasContent ? recipe : null;
};

/** Make any stored value safe to edit: right shapes, blank rows kept. */
export const coerceRecipe = (value: unknown): Recipe => {
    const base = emptyRecipe();
    if (!value || typeof value !== "object" || Array.isArray(value)) return base;
    const v = value as Record<string, unknown>;
    const s = (x: unknown) => (typeof x === "string" ? x : "");
    const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x > 0 ? x : null);
    const arr = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
    const rec = (x: unknown): Record<string, unknown> =>
        x && typeof x === "object" ? (x as Record<string, unknown>) : {};
    return {
        intro: s(v.intro),
        prepMinutes: num(v.prepMinutes),
        cookMinutes: num(v.cookMinutes),
        servings: s(v.servings),
        ingredientGroups: arr(v.ingredientGroups).map((g) => ({
            title: s(rec(g).title),
            items: arr(rec(g).items).map(s),
        })),
        stepGroups: arr(v.stepGroups).map((g) => ({
            title: s(rec(g).title),
            steps: arr(rec(g).steps).map((st) => ({
                text: s(rec(st).text),
                ...(s(rec(st).image) ? { image: s(rec(st).image) } : {}),
            })),
        })),
        notes: s(v.notes),
        videoUrl: s(v.videoUrl),
        photos: arr(v.photos).map(s).filter(Boolean),
    };
};
