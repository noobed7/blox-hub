/* eslint-disable @next/next/no-img-element */
import { Clock, Users } from "lucide-react";
import type { Recipe } from "@/types/recipe";
import { formatMinutes, resolveVideo, safeImageUrl, safeLinkUrl, totalMinutes } from "@/lib/recipe-format";
import { t, type PublicI18n, type StringKey } from "./i18n";
import { cn } from "./cn";
import { LAYOUT } from "./style/layout";
import { RecipeText } from "./RecipeText";

interface Props {
    recipe?: Recipe;
    ingredientsTitle?: string;
    stepsTitle?: string;
    notesTitle?: string;
    showTimes?: boolean;
    i18n?: PublicI18n;
    /** data-bf attributes of the block. */
    root?: Record<string, string>;
}

const HEADING = "font-heading text-foreground";

const Heading = ({ children }: { children: React.ReactNode }) => (
    <h2 data-bf-part="title" className={cn("mb-4 text-2xl font-bold", HEADING)}>{children}</h2>
);

const SubHeading = ({ children }: { children: React.ReactNode }) => (
    <h3 data-bf-part="title" className={cn("mb-2 mt-6 text-lg font-semibold", HEADING)}>{children}</h3>
);

/** The author's own heading; the site language is only used when none is set. */
const pickTitle = (custom: string | undefined, key: StringKey, i18n?: PublicI18n): string =>
    (custom ?? "").trim() || t(i18n, key);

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
                            const img = safeImageUrl(s.image);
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
    const safe = urls.map(safeImageUrl).filter(Boolean);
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
    i18n,
    root,
}: Props) => {
    const hLabel = t(i18n, "recipeHours");
    const mLabel = t(i18n, "recipeMinutes");
    const time = (m: number | null) => (m ? formatMinutes(m, hLabel, mLabel) : "");
    const iconCls = "h-5 w-5 flex-shrink-0 text-primary";
    
    const metas: { icon: React.ReactNode; label: string; value: string }[] = [];
    const servings = recipe?.servings ?? "";
    if (showTimes && recipe) {
        const total = totalMinutes(recipe);
        if (recipe.prepMinutes) metas.push({ icon: <Clock className={iconCls} />, label: t(i18n, "recipePrep"), value: time(recipe.prepMinutes) });
        if (recipe.cookMinutes) metas.push({ icon: <Clock className={iconCls} />, label: t(i18n, "recipeCook"), value: time(recipe.cookMinutes) });
        if (total && recipe.prepMinutes && recipe.cookMinutes) metas.push({ icon: <Clock className={iconCls} />, label: t(i18n, "recipeTotal"), value: time(total) });
    }
    if (showTimes && servings) metas.push({ icon: <Users className={iconCls} />, label: t(i18n, "recipeServings"), value: servings });

    const strip = metas.length > 0 && (
        <div data-bf-part="card" className="mb-6 grid grid-cols-2 gap-4 rounded-lg p-4 sm:flex sm:flex-wrap sm:gap-8 bg-muted text-foreground">
            {metas.map((m, i) => <Meta key={i} {...m} />)}
        </div>
    );

    const ingTitle = pickTitle(ingredientsTitle, "recipeIngredients", i18n);

    if (!recipe) return null;

    const video = recipe.videoUrl ? resolveVideo(recipe.videoUrl) : null;
    const videoHref = safeLinkUrl(recipe.videoUrl);

    return (
        <div {...root} className="max-w-none p-4">
            {recipe.intro && (
                <p data-bf-part="text" className="mb-6 whitespace-pre-line text-lg leading-relaxed text-foreground/85"><RecipeText text={recipe.intro} /></p>
            )}
            <Photos urls={recipe.introPhotos} />
            {strip}
            <Ingredients groups={recipe.ingredientGroups} title={ingTitle} />
            <Photos urls={recipe.ingredientPhotos} />
            <Steps groups={recipe.stepGroups} title={pickTitle(stepsTitle, "recipeSteps", i18n)} />
            {recipe.notes && (
                <section className="mb-8">
                    <Heading>{pickTitle(notesTitle, "recipeNotes", i18n)}</Heading>
                    <p data-bf-part="text" className="m-0 whitespace-pre-line leading-relaxed text-foreground/85"><RecipeText text={recipe.notes} /></p>
                </section>
            )}
            {video && (
                <section className="mb-8">
                    <Heading>{t(i18n, "recipeVideo")}</Heading>
                    {video.kind === "embed" ? (
                        <div className={cn("relative overflow-hidden rounded-lg", LAYOUT.recipeVideo)}style={{ aspectRatio: "16 / 9" }}>
                            <iframe
                                src={video.src}
                                title={t(i18n, "recipeVideo")}
                                className="absolute inset-0 h-full w-full border-0"
                                loading="lazy"
                                allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                                allowFullScreen
                                referrerPolicy="strict-origin-when-cross-origin"
                            />
                        </div>
                    ) : (
                        <a
                            data-bf-part="link"
                            href={videoHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[44px] items-center underline text-primary"
                        >
                            {t(i18n, "recipeWatchVideo")}
                        </a>
                    )}
                </section>
            )}
            <Photos urls={recipe.photos} />
            {recipe.tags.length > 0 && (
                <ul className="m-0 mt-2 flex list-none flex-wrap gap-2 p-0" aria-label="Tags">
                    {recipe.tags.map((tag) => (
                        <li key={tag}>
                            <a
                                data-bf-part="chip"
                                href={`/search?q=${encodeURIComponent(tag)}`}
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
