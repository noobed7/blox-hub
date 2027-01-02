import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ArrowDown, ArrowUp, ClipboardPaste, Image as ImageIcon, Plus, Trash2, X } from "lucide-react";
import type { Recipe, RecipeIngredientGroup, RecipeStepGroup } from "@/lib/recipe";
import {
    coerceRecipe,
    mergeSplitIntoRecipe,
    splitIngredientLines,
    splitRecipeText,
    splitSteps,
} from "./parse";

interface RecipeEditorProps {
    value: unknown;
    onChange: (recipe: Recipe) => void;
    /** Opens the media library; the callback receives the chosen image URL. */
    onPickImage: (setter: (url: string) => void) => void;
}

const BTN = "min-h-11";

/** The list with the item swapped one place earlier (-1) or later (1). */
const moved = <T,>(list: T[], from: number, dir: -1 | 1): T[] => {
    const next = [...list];
    [next[from], next[from + dir]] = [next[from + dir], next[from]];
    return next;
};

const MoveButtons = <T,>({
    list,
    index,
    name,
    onChange,
}: {
    list: T[];
    index: number;
    /** What is being moved, for the button labels. */
    name: string;
    onChange: (list: T[]) => void;
}) => (
    <>
        {([-1, 1] as const).map((dir) => (
            <Button
                key={dir}
                type="button"
                variant="outline"
                size="icon"
                className="h-11 w-11 shrink-0"
                aria-label={`Move ${name} ${dir < 0 ? "up" : "down"}`}
                disabled={index + dir < 0 || index + dir >= list.length}
                onClick={() => onChange(moved(list, index, dir))}
            >
                {dir < 0 ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />}
            </Button>
        ))}
    </>
);

export const RecipeEditor = ({ value, onChange, onPickImage }: RecipeEditorProps) => {
    const recipe = coerceRecipe(value);
    const set = (patch: Partial<Recipe>) => onChange({ ...recipe, ...patch });

    // What is shown: one empty group when there are none yet (not stored until edited).
    const ingredientGroups: RecipeIngredientGroup[] = recipe.ingredientGroups.length
        ? recipe.ingredientGroups
        : [{ title: "", items: [""] }];
    const stepGroups: RecipeStepGroup[] = recipe.stepGroups.length
        ? recipe.stepGroups
        : [{ title: "", steps: [{ text: "" }] }];

    return (
        <div className="space-y-8">
            <PasteWhole recipe={recipe} onMerge={onChange} />

            <section className="space-y-2">
                <Label htmlFor="recipe-intro">Intro</Label>
                <Textarea
                    id="recipe-intro"
                    rows={4}
                    value={recipe.intro}
                    onChange={(e) => set({ intro: e.target.value })}
                    placeholder="A few words about the dish"
                />
            </section>

            <PhotoList
                label="Photos after the intro"
                urls={recipe.introPhotos}
                onChange={(introPhotos) => set({ introPhotos })}
                onPickImage={onPickImage}
            />

            <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-2">
                    <Label htmlFor="recipe-prep">Prep (minutes)</Label>
                    <MinutesInput id="recipe-prep" value={recipe.prepMinutes} onChange={(v) => set({ prepMinutes: v })} />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="recipe-cook">Cook (minutes)</Label>
                    <MinutesInput id="recipe-cook" value={recipe.cookMinutes} onChange={(v) => set({ cookMinutes: v })} />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="recipe-servings">Servings</Label>
                    <Input
                        id="recipe-servings"
                        className={BTN}
                        value={recipe.servings}
                        onChange={(e) => set({ servings: e.target.value })}
                        placeholder="e.g. 4 portions"
                    />
                </div>
            </section>

            <IngredientsSection groups={ingredientGroups} onChange={(g) => set({ ingredientGroups: g })} />

            <PhotoList
                label="Photos after the ingredients"
                urls={recipe.ingredientPhotos}
                onChange={(ingredientPhotos) => set({ ingredientPhotos })}
                onPickImage={onPickImage}
            />

            <StepsSection groups={stepGroups} onChange={(g) => set({ stepGroups: g })} onPickImage={onPickImage} />

            <section className="space-y-2">
                <Label htmlFor="recipe-notes">Notes</Label>
                <Textarea
                    id="recipe-notes"
                    rows={3}
                    value={recipe.notes}
                    onChange={(e) => set({ notes: e.target.value })}
                    placeholder="Tips, storage, variations"
                />
            </section>

            <section className="space-y-2">
                <Label htmlFor="recipe-video">Video link</Label>
                <Input
                    id="recipe-video"
                    className={BTN}
                    type="url"
                    inputMode="url"
                    value={recipe.videoUrl}
                    onChange={(e) => set({ videoUrl: e.target.value })}
                    placeholder="https://www.youtube.com/watch?v=..."
                />
            </section>

            <PhotoList
                label="Photos at the end"
                urls={recipe.photos}
                onChange={(photos) => set({ photos })}
                onPickImage={onPickImage}
            />

            <section className="space-y-2">
                <Label htmlFor="recipe-tags">Tags</Label>
                <TagsInput id="recipe-tags" tags={recipe.tags} onChange={(tags) => set({ tags })} />
            </section>
        </div>
    );
};

const PhotoList = ({
    label,
    urls,
    onChange,
    onPickImage,
}: {
    label: string;
    urls: string[];
    onChange: (urls: string[]) => void;
    onPickImage: (setter: (url: string) => void) => void;
}) => (
    <section className="space-y-3">
        <Label>{label}</Label>
        {urls.length > 0 && (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {urls.map((url, i) => (
                    <li key={`${url}-${i}`} className="space-y-2">
                        <img src={url} alt="" className="h-28 w-full rounded-md border object-cover" />
                        {urls.length > 1 && (
                            <div className="flex justify-center gap-2">
                                <MoveButtons list={urls} index={i} name={`photo ${i + 1}`} onChange={onChange} />
                            </div>
                        )}
                        <Button
                            type="button"
                            variant="outline"
                            className={`${BTN} w-full`}
                            onClick={() => onChange(urls.filter((_, j) => j !== i))}
                        >
                            <X className="mr-2 h-4 w-4" /> Remove
                        </Button>
                    </li>
                ))}
            </ul>
        )}
        <Button
            type="button"
            variant="outline"
            className={`${BTN} w-full sm:w-auto`}
            onClick={() => onPickImage((url) => onChange([...urls, url]))}
        >
            <ImageIcon className="mr-2 h-4 w-4" /> Add a photo
        </Button>
    </section>
);

/** Comma separated tags; the text is kept while typing and cleaned into a list. */
const TagsInput = ({ id, tags, onChange }: { id: string; tags: string[]; onChange: (tags: string[]) => void }) => {
    const [draft, setDraft] = useState(tags.join(", "));
    const last = useRef(tags);
    useEffect(() => {
        if (JSON.stringify(last.current) !== JSON.stringify(tags)) setDraft(tags.join(", "));
        last.current = tags;
    }, [tags]);
    return (
        <Input
            id={id}
            className={BTN}
            value={draft}
            onChange={(e) => {
                setDraft(e.target.value);
                const next = [...new Set(e.target.value.split(",").map((t) => t.trim()).filter(Boolean))];
                last.current = next;
                onChange(next);
            }}
            placeholder="lowcarb, quick"
        />
    );
};

const MinutesInput = ({
    id,
    value,
    onChange,
}: {
    id: string;
    value: number | null;
    onChange: (v: number | null) => void;
}) => (
    <Input
        id={id}
        className={BTN}
        type="number"
        inputMode="numeric"
        min={0}
        value={value ?? ""}
        onChange={(e) => {
            const n = Number(e.target.value);
            onChange(e.target.value === "" || !Number.isFinite(n) || n <= 0 ? null : Math.round(n));
        }}
    />
);

// ------------------------------------------------------------- paste whole

const PasteWhole = ({ recipe, onMerge }: { recipe: Recipe; onMerge: (r: Recipe) => void }) => {
    const [open, setOpen] = useState(false);
    const [text, setText] = useState("");
    const [draft, setDraft] = useState<{ intro: string; ingredients: string; steps: string; notes: string } | null>(null);
    const [foundHeadings, setFoundHeadings] = useState(true);

    const hasContent =
        recipe.intro || recipe.notes || recipe.ingredientGroups.length || recipe.stepGroups.length;

    const split = () => {
        const r = splitRecipeText(text);
        setFoundHeadings(r.foundHeadings);
        setDraft({
            intro: r.intro,
            ingredients: r.ingredients.join("\n"),
            steps: r.steps.join("\n\n"),
            notes: r.notes,
        });
    };
    const close = () => {
        setOpen(false);
        setText("");
        setDraft(null);
    };
    const add = () => {
        if (!draft) return;
        onMerge(
            mergeSplitIntoRecipe(recipe, {
                intro: draft.intro,
                ingredients: splitIngredientLines(draft.ingredients),
                steps: splitSteps(draft.steps),
                notes: draft.notes,
            })
        );
        close();
    };

    if (!open) {
        return (
            <Button type="button" variant="secondary" className={`${BTN} w-full`} onClick={() => setOpen(true)}>
                <ClipboardPaste className="mr-2 h-4 w-4" /> Paste a whole recipe
            </Button>
        );
    }

    return (
        <section className="space-y-3 rounded-lg border bg-muted/30 p-3">
            <h3 className="font-medium">Paste a whole recipe</h3>
            {!draft ? (
                <>
                    <p className="text-sm text-muted-foreground">
                        Paste the recipe from your notes. Headings like Продукти, Приготвяне and Бележки are used to
                        split it. You can correct the result before it is added.
                    </p>
                    <Textarea
                        rows={10}
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        placeholder="Paste here"
                    />
                    <div className="flex flex-col gap-2 sm:flex-row">
                        <Button type="button" className={BTN} disabled={!text.trim()} onClick={split}>
                            Split it
                        </Button>
                        <Button type="button" variant="outline" className={BTN} onClick={close}>
                            Cancel
                        </Button>
                    </div>
                </>
            ) : (
                <>
                    {!foundHeadings && (
                        <p className="text-sm text-amber-700">
                            No headings were found, so everything went into the intro. Move the parts where they belong.
                        </p>
                    )}
                    {hasContent && (
                        <p className="text-sm text-muted-foreground">
                            Nothing you already wrote is replaced: this is added after it.
                        </p>
                    )}
                    <DraftField label="Intro" rows={3} value={draft.intro} onChange={(v) => setDraft({ ...draft, intro: v })} />
                    <DraftField
                        label="Ingredients (one per line)"
                        rows={6}
                        value={draft.ingredients}
                        onChange={(v) => setDraft({ ...draft, ingredients: v })}
                    />
                    <DraftField
                        label="Steps (blank line between steps)"
                        rows={8}
                        value={draft.steps}
                        onChange={(v) => setDraft({ ...draft, steps: v })}
                    />
                    <DraftField label="Notes" rows={3} value={draft.notes} onChange={(v) => setDraft({ ...draft, notes: v })} />
                    <div className="flex flex-col gap-2 sm:flex-row">
                        <Button type="button" className={BTN} onClick={add}>
                            Add to recipe
                        </Button>
                        <Button type="button" variant="outline" className={BTN} onClick={() => setDraft(null)}>
                            Back
                        </Button>
                        <Button type="button" variant="ghost" className={BTN} onClick={close}>
                            Cancel
                        </Button>
                    </div>
                </>
            )}
        </section>
    );
};

const DraftField = ({
    label,
    rows,
    value,
    onChange,
}: {
    label: string;
    rows: number;
    value: string;
    onChange: (v: string) => void;
}) => (
    <div className="space-y-1">
        <Label>{label}</Label>
        <Textarea rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
);

// ------------------------------------------------------------- ingredients

const IngredientsSection = ({
    groups,
    onChange,
}: {
    groups: RecipeIngredientGroup[];
    onChange: (g: RecipeIngredientGroup[]) => void;
}) => {
    const refs = useRef(new Map<string, HTMLInputElement>());
    const [focus, setFocus] = useState<string | null>(null);
    useEffect(() => {
        if (!focus) return;
        refs.current.get(focus)?.focus();
        setFocus(null);
    }, [focus, groups]);

    const updateGroup = (gi: number, patch: Partial<RecipeIngredientGroup>) =>
        onChange(groups.map((g, i) => (i === gi ? { ...g, ...patch } : g)));

    const setItems = (gi: number, items: string[], focusIndex?: number) => {
        updateGroup(gi, { items });
        if (focusIndex !== undefined) setFocus(`${gi}:${focusIndex}`);
    };

    return (
        <section className="space-y-4">
            <Label className="text-base">Ingredients</Label>
            {groups.map((group, gi) => (
                <div key={gi} className="space-y-3 rounded-lg border p-3">
                    <Input
                        className={BTN}
                        value={group.title}
                        onChange={(e) => updateGroup(gi, { title: e.target.value })}
                        placeholder="Group name (optional), e.g. For the dough"
                        aria-label="Ingredient group name"
                    />
                    {groups.length > 1 && (
                        <div className="flex items-center justify-end gap-2">
                            <span className="mr-auto text-sm text-muted-foreground">Move this group</span>
                            <MoveButtons list={groups} index={gi} name={`ingredient group ${gi + 1}`} onChange={onChange} />
                        </div>
                    )}
                    <ul className="space-y-2">
                        {group.items.map((item, ii) => (
                            <li key={ii} className="flex flex-wrap justify-end gap-2">
                                <Input
                                    className={`${BTN} flex-1 basis-full sm:basis-0`}
                                    ref={(el) => {
                                        if (el) refs.current.set(`${gi}:${ii}`, el);
                                        else refs.current.delete(`${gi}:${ii}`);
                                    }}
                                    value={item}
                                    enterKeyHint="next"
                                    placeholder="e.g. 2 eggs"
                                    aria-label={`Ingredient ${ii + 1}`}
                                    onChange={(e) => setItems(gi, group.items.map((x, j) => (j === ii ? e.target.value : x)))}
                                    onKeyDown={(e) => {
                                        if (e.key !== "Enter") return;
                                        e.preventDefault();
                                        const next = [...group.items];
                                        next.splice(ii + 1, 0, "");
                                        setItems(gi, next, ii + 1);
                                    }}
                                    onPaste={(e) => {
                                        const pasted = e.clipboardData.getData("text");
                                        if (!/\r?\n/.test(pasted.trim())) return;
                                        e.preventDefault();
                                        const lines = splitIngredientLines(pasted);
                                        if (!lines.length) return;
                                        const el = e.currentTarget;
                                        const before = item.slice(0, el.selectionStart ?? item.length);
                                        const after = item.slice(el.selectionEnd ?? item.length);
                                        const merged = [...lines];
                                        merged[0] = before + merged[0];
                                        merged[merged.length - 1] += after;
                                        const next = [...group.items];
                                        next.splice(ii, 1, ...merged);
                                        setItems(gi, next, ii + merged.length - 1);
                                    }}
                                />
                                {group.items.length > 1 && (
                                    <MoveButtons
                                        list={group.items}
                                        index={ii}
                                        name={`ingredient ${ii + 1}`}
                                        onChange={(items) => setItems(gi, items)}
                                    />
                                )}
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    className="h-11 w-11 shrink-0"
                                    aria-label={`Remove ingredient ${ii + 1}`}
                                    onClick={() => setItems(gi, group.items.filter((_, j) => j !== ii))}
                                >
                                    <X className="h-4 w-4" />
                                </Button>
                            </li>
                        ))}
                    </ul>
                    <div className="flex flex-col gap-2 sm:flex-row">
                        <Button
                            type="button"
                            variant="outline"
                            className={BTN}
                            onClick={() => setItems(gi, [...group.items, ""], group.items.length)}
                        >
                            <Plus className="mr-2 h-4 w-4" /> Add ingredient
                        </Button>
                        {groups.length > 1 && (
                            <Button
                                type="button"
                                variant="ghost"
                                className={BTN}
                                onClick={() => onChange(groups.filter((_, i) => i !== gi))}
                            >
                                <Trash2 className="mr-2 h-4 w-4" /> Remove this group
                            </Button>
                        )}
                    </div>
                </div>
            ))}
            <Button
                type="button"
                variant="secondary"
                className={`${BTN} w-full sm:w-auto`}
                onClick={() => {
                    onChange([...groups, { title: "", items: [""] }]);
                    setFocus(`${groups.length}:0`);
                }}
            >
                <Plus className="mr-2 h-4 w-4" /> Add another group
            </Button>
        </section>
    );
};

// ------------------------------------------------------------------- steps

const StepsSection = ({
    groups,
    onChange,
    onPickImage,
}: {
    groups: RecipeStepGroup[];
    onChange: (g: RecipeStepGroup[]) => void;
    onPickImage: (setter: (url: string) => void) => void;
}) => {
    const updateGroup = (gi: number, patch: Partial<RecipeStepGroup>) =>
        onChange(groups.map((g, i) => (i === gi ? { ...g, ...patch } : g)));

    const updateStep = (gi: number, si: number, patch: { text?: string; image?: string | undefined }) =>
        updateGroup(gi, {
            steps: groups[gi].steps.map((s, i) => {
                if (i !== si) return s;
                const next = { ...s, ...patch };
                if (!next.image) delete next.image;
                return next;
            }),
        });

    const move = (gi: number, si: number, dir: -1 | 1) => {
        const steps = [...groups[gi].steps];
        const to = si + dir;
        if (to < 0 || to >= steps.length) return;
        [steps[si], steps[to]] = [steps[to], steps[si]];
        updateGroup(gi, { steps });
    };

    return (
        <section className="space-y-4">
            <Label className="text-base">Steps</Label>
            {groups.map((group, gi) => (
                <div key={gi} className="space-y-3 rounded-lg border p-3">
                    <Input
                        className={BTN}
                        value={group.title}
                        onChange={(e) => updateGroup(gi, { title: e.target.value })}
                        placeholder="Group name (optional), e.g. The sauce"
                        aria-label="Step group name"
                    />
                    {groups.length > 1 && (
                        <div className="flex items-center justify-end gap-2">
                            <span className="mr-auto text-sm text-muted-foreground">Move this group</span>
                            <MoveButtons list={groups} index={gi} name={`step group ${gi + 1}`} onChange={onChange} />
                        </div>
                    )}
                    <ol className="space-y-3">
                        {group.steps.map((step, si) => (
                            <li key={si} className="space-y-2 rounded-md bg-muted/30 p-2">
                                <Label htmlFor={`step-${gi}-${si}`}>Step {si + 1}</Label>
                                <Textarea
                                    id={`step-${gi}-${si}`}
                                    rows={3}
                                    value={step.text}
                                    onChange={(e) => updateStep(gi, si, { text: e.target.value })}
                                    placeholder="What to do"
                                />
                                {step.image && (
                                    <img src={step.image} alt="" className="h-32 w-full rounded-md border object-cover" />
                                )}
                                <div className="grid grid-cols-2 gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className={BTN}
                                        onClick={() => onPickImage((url) => updateStep(gi, si, { image: url }))}
                                    >
                                        <ImageIcon className="mr-2 h-4 w-4" />
                                        {step.image ? "Change photo" : "Add photo"}
                                    </Button>
                                    {step.image ? (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            className={BTN}
                                            onClick={() => updateStep(gi, si, { image: undefined })}
                                        >
                                            Remove photo
                                        </Button>
                                    ) : (
                                        <span />
                                    )}
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className={BTN}
                                        disabled={si === 0}
                                        onClick={() => move(gi, si, -1)}
                                    >
                                        <ArrowUp className="mr-2 h-4 w-4" /> Move up
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className={BTN}
                                        disabled={si === group.steps.length - 1}
                                        onClick={() => move(gi, si, 1)}
                                    >
                                        <ArrowDown className="mr-2 h-4 w-4" /> Move down
                                    </Button>
                                </div>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className={`${BTN} w-full`}
                                    onClick={() => updateGroup(gi, { steps: group.steps.filter((_, i) => i !== si) })}
                                >
                                    <Trash2 className="mr-2 h-4 w-4" /> Delete step {si + 1}
                                </Button>
                            </li>
                        ))}
                    </ol>
                    <div className="flex flex-col gap-2 sm:flex-row">
                        <Button
                            type="button"
                            variant="outline"
                            className={BTN}
                            onClick={() => updateGroup(gi, { steps: [...group.steps, { text: "" }] })}
                        >
                            <Plus className="mr-2 h-4 w-4" /> Add step
                        </Button>
                        {groups.length > 1 && (
                            <Button
                                type="button"
                                variant="ghost"
                                className={BTN}
                                onClick={() => onChange(groups.filter((_, i) => i !== gi))}
                            >
                                <Trash2 className="mr-2 h-4 w-4" /> Remove this group
                            </Button>
                        )}
                    </div>
                </div>
            ))}
            <Button
                type="button"
                variant="secondary"
                className={`${BTN} w-full sm:w-auto`}
                onClick={() => onChange([...groups, { title: "", steps: [{ text: "" }] }])}
            >
                <Plus className="mr-2 h-4 w-4" /> Add another group
            </Button>
        </section>
    );
};
