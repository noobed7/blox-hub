import { Clock, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { LAYOUT } from "@style";
import { parseLinks, type Recipe } from "@/lib/recipe";
import { SAMPLE_RECIPE } from "@/lib/sampleData";
import { useSiteStrings, type SiteStrings } from "./siteStrings";

// Builder copy of backend/src/render/RecipeDetails.tsx: same markup and classes.

const RecipeText = ({ text }: { text: string }) => (
    <>
        {parseLinks(text).map((part, i) =>
            part.href ? (
                <a data-bf-part="link" key={i} href={part.href} onClick={(e) => e.preventDefault()} className="underline break-words text-primary">
                    {part.text}
                </a>
            ) : (
                <span key={i}>{part.text}</span>
            )
        )}
    </>
);

interface Props {
    recipe?: Recipe;
    ingredientsTitle?: string;
    stepsTitle?: string;
    notesTitle?: string;
    showTimes?: boolean;
    root?: Record<string, string>;
}

const formatMinutes = (m: number, h: string, min: string) =>
    m >= 60 ? `${Math.floor(m / 60)} ${h}${m % 60 ? ` ${m % 60} ${min}` : ""}` : `${m} ${min}`;

const HEADING = "font-heading text-foreground";

const Heading = ({ children }: { children: React.ReactNode }) => (
    <h2 data-bf-part="title" className={cn("mb-4 text-2xl font-bold", HEADING)}>{children}</h2>
);

const SubHeading = ({ children }: { children: React.ReactNode }) => (
    <h3 data-bf-part="title" className={cn("mb-2 mt-6 text-lg font-semibold", HEADING)}>{children}</h3>
);

/** The author's own heading; the site language is only used when none is set. */
const pickTitle = (custom: string | undefined, fallback: string): string => (custom ?? "").trim() || fallback;

const Ingredients = ({ groups, title }: { groups: { title: string; items: string[] }[]; title: string }) => {
    if (!groups.some((g) => g.items.length)) return null;
    return (
        <section className="mb-8">
            <Heading>{title}</Heading>
            {groups.map((g, gi) => (
                <div key={gi}>
                    {g.title && <SubHeading>{g.title}</SubHeading>}
                    <ul className="m-0 list-none p-0">
                        {g.items.map((item, i) => (
                            <li key={i}>
                                <label className="flex min-h-[44px] cursor-pointer items-center gap-3 py-1">
                                    <input
                                        type="checkbox"
                                        className="peer h-6 w-6 flex-shrink-0 cursor-pointer accent-[hsl(var(--primary))]"
                                    />
                                    <span data-bf-part="text" className="text-foreground/85 peer-checked:line-through peer-checked:opacity-60">
                                        <RecipeText text={item} />
                                    </span>
                                </label>
                            </li>
                        ))}
                    </ul>
                </div>
            ))}
        </section>
    );
};

const Steps = ({ groups, title }: { groups: Recipe["stepGroups"]; title: string }) => {
    if (!groups.length) return null;
    return (
        <section className="mb-8">
            <Heading>{title}</Heading>
            {groups.map((g, gi) => (
                <div key={gi}>
                    {g.title && <SubHeading>{g.title}</SubHeading>}
                    <ol className="m-0 list-none space-y-5 p-0">
                        {g.steps.map((s, i) => {
                            const img = s.image;
                            return (
                                <li key={i} className="flex gap-3">
                                    <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-sm font-bold bg-primary text-primary-foreground">
                                        {i + 1}
                                    </span>
                                    <div className="min-w-0 flex-1 pt-1">
                                        {s.text && <p data-bf-part="text" className="m-0 whitespace-pre-line leading-relaxed text-foreground/85"><RecipeText text={s.text} /></p>}
                                        {img && <img data-bf-part="image" src={img} alt="" loading="lazy" className={cn("mt-3", LAYOUT.recipeStepImage)} />}
                                    </div>
                                </li>
                            );
                        })}
                    </ol>
                </div>
            ))}
        </section>
    );
};

const Photos = ({ urls }: { urls: string[] }) => {
    const safe = urls.filter(Boolean);
    if (!safe.length) return null;
    return (
        <section className={cn("mb-8", safe.length > 1 ? LAYOUT.recipePhotos : LAYOUT.recipePhoto)}>
            {safe.map((src, i) => (
                <img data-bf-part="image" key={i} src={src} alt="" loading="lazy" className={LAYOUT.recipePhotoImage} />
            ))}
        </section>
    );
};

const Meta = ({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) => (
    <div className="flex items-center gap-2">
        {icon}
        <div>
            <div data-bf-part="meta" className="text-xs uppercase tracking-wide opacity-60">{label}</div>
            <div data-bf-part="meta" className="font-semibold">{value}</div>
        </div>
    </div>
);

export const RecipeDetails = ({
    recipe,
    ingredientsTitle,
    stepsTitle,
    notesTitle,
    showTimes = true,
    root,
}: Props) => {
    const strings: SiteStrings = useSiteStrings();
    // Nothing to show yet: preview with a sample so the layout is visible.
    const shown = recipe ?? SAMPLE_RECIPE;
    const hLabel = strings.recipeHours;
    const mLabel = strings.recipeMinutes;
    const time = (m: number | null) => (m ? formatMinutes(m, hLabel, mLabel) : "");
    const iconCls = "h-5 w-5 flex-shrink-0 text-primary";
    
    const metas: { icon: React.ReactNode; label: string; value: string }[] = [];
    const servings = shown.servings ?? "";
    if (showTimes) {
        const total = (shown.prepMinutes ?? 0) + (shown.cookMinutes ?? 0);
        if (shown.prepMinutes) metas.push({ icon: <Clock className={iconCls} />, label: strings.recipePrep, value: time(shown.prepMinutes) });
        if (shown.cookMinutes) metas.push({ icon: <Clock className={iconCls} />, label: strings.recipeCook, value: time(shown.cookMinutes) });
        if (total && shown.prepMinutes && shown.cookMinutes) metas.push({ icon: <Clock className={iconCls} />, label: strings.recipeTotal, value: time(total) });
    }
    if (showTimes && servings) metas.push({ icon: <Users className={iconCls} />, label: strings.recipeServings, value: servings });

    const strip = metas.length > 0 && (
        <div data-bf-part="card" className="mb-6 grid grid-cols-2 gap-4 rounded-lg p-4 sm:flex sm:flex-wrap sm:gap-8 bg-muted text-foreground">
            {metas.map((m, i) => <Meta key={i} {...m} />)}
        </div>
    );

    const ingTitle = pickTitle(ingredientsTitle, strings.recipeIngredients);

        return (
        <div {...root} className="max-w-none p-4">
            {shown.intro && (
                <p data-bf-part="text" className="mb-6 whitespace-pre-line text-lg leading-relaxed text-foreground/85"><RecipeText text={shown.intro} /></p>
            )}
            <Photos urls={shown.introPhotos} />
            {strip}
            <Ingredients groups={shown.ingredientGroups} title={ingTitle} />
            <Photos urls={shown.ingredientPhotos} />
            <Steps groups={shown.stepGroups} title={pickTitle(stepsTitle, strings.recipeSteps)} />
            {shown.notes && (
                <section className="mb-8">
                    <Heading>{pickTitle(notesTitle, strings.recipeNotes)}</Heading>
                    <p data-bf-part="text" className="m-0 whitespace-pre-line leading-relaxed text-foreground/85"><RecipeText text={shown.notes} /></p>
                </section>
            )}
            {shown.videoUrl && (
                <section className="mb-8">
                    <Heading>{strings.recipeVideo}</Heading>
                    <a data-bf-part="link" href={shown.videoUrl} onClick={(e) => e.preventDefault()} className="inline-flex min-h-[44px] items-center underline text-primary">
                        {strings.recipeWatchVideo}
                    </a>
                </section>
            )}
            <Photos urls={shown.photos} />
            {shown.tags.length > 0 && (
                <ul className="m-0 mt-2 flex list-none flex-wrap gap-2 p-0" aria-label="Tags">
                    {shown.tags.map((tag) => (
                        <li key={tag}>
                            <a
                                data-bf-part="chip"
                                href={`/search?q=${encodeURIComponent(tag)}`}
                                onClick={(e) => e.preventDefault()}
                                className="inline-flex min-h-[44px] items-center rounded-full px-4 text-sm bg-muted text-foreground"
                            >
                                #{tag}
                            </a>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
};
