/* eslint-disable @next/next/no-img-element */
import { Clock, Users } from "lucide-react";
import type { Recipe } from "@/types/recipe";
import { formatMinutes, resolveVideo, safeImageUrl, safeLinkUrl, totalMinutes } from "@/lib/recipe-format";
import { t, type PublicI18n, type StringKey } from "./i18n";
import { cn } from "./cn";
import { RecipeText } from "./RecipeText";

interface Props {
    recipe?: Recipe;
    ingredientsTitle?: string;
    stepsTitle?: string;
    notesTitle?: string;
    showTimes?: boolean;
    i18n?: PublicI18n;
}

const HEADING_STYLE = { fontFamily: "var(--font-heading, serif)", color: "hsl(var(--foreground))" } as const;
const BODY_STYLE = { color: "hsl(var(--foreground) / 0.85)" } as const;

const Heading = ({ children }: { children: React.ReactNode }) => (
    <h2 className="mb-4 text-2xl font-bold" style={HEADING_STYLE}>{children}</h2>
);

const SubHeading = ({ children }: { children: React.ReactNode }) => (
    <h3 className="mb-2 mt-6 text-lg font-semibold" style={HEADING_STYLE}>{children}</h3>
);

/** The author's title, unless it is still the stock Bulgarian default on an English site. */
const pickTitle = (custom: string | undefined, key: StringKey, i18n?: PublicI18n): string => {
    const bgDefault = t({ language: "bg", timezone: "UTC", dateFormat: "" }, key);
    const v = (custom ?? "").trim();
    if (!v || (v === bgDefault && i18n?.language !== "bg")) return t(i18n, key);
    return v;
};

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
                                        className="peer h-6 w-6 flex-shrink-0 cursor-pointer"
                                        style={{ accentColor: "hsl(var(--primary))" }}
                                    />
                                    <span className="peer-checked:line-through peer-checked:opacity-60" style={BODY_STYLE}>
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
                                    <span
                                        className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-sm font-bold"
                                        style={{ backgroundColor: "hsl(var(--primary))", color: "hsl(var(--primary-foreground, 0 0% 100%))" }}
                                    >
                                        {i + 1}
                                    </span>
                                    <div className="min-w-0 flex-1 pt-1">
                                        {s.text && <p className="m-0 whitespace-pre-line leading-relaxed" style={BODY_STYLE}><RecipeText text={s.text} /></p>}
                                        {img && <img src={img} alt="" loading="lazy" className="mt-3 h-auto w-full rounded-lg" />}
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
        <section className={cn("mb-8 grid gap-3", safe.length > 1 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1")}>
            {safe.map((src, i) => (
                <img key={i} src={src} alt="" loading="lazy" className="h-auto w-full rounded-lg" />
            ))}
        </section>
    );
};

const Meta = ({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) => (
    <div className="flex items-center gap-2">
        {icon}
        <div>
            <div className="text-xs uppercase tracking-wide opacity-60">{label}</div>
            <div className="font-semibold">{value}</div>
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
}: Props) => {
    const hLabel = t(i18n, "recipeHours");
    const mLabel = t(i18n, "recipeMinutes");
    const time = (m: number | null) => (m ? formatMinutes(m, hLabel, mLabel) : "");
    const iconCls = "h-5 w-5 flex-shrink-0";
    const iconStyle = { color: "hsl(var(--primary))" };

    const metas: { icon: React.ReactNode; label: string; value: string }[] = [];
    const servings = recipe?.servings ?? "";
    if (showTimes && recipe) {
        const total = totalMinutes(recipe);
        if (recipe.prepMinutes) metas.push({ icon: <Clock className={iconCls} style={iconStyle} />, label: t(i18n, "recipePrep"), value: time(recipe.prepMinutes) });
        if (recipe.cookMinutes) metas.push({ icon: <Clock className={iconCls} style={iconStyle} />, label: t(i18n, "recipeCook"), value: time(recipe.cookMinutes) });
        if (total && recipe.prepMinutes && recipe.cookMinutes) metas.push({ icon: <Clock className={iconCls} style={iconStyle} />, label: t(i18n, "recipeTotal"), value: time(total) });
    }
    if (servings) metas.push({ icon: <Users className={iconCls} style={iconStyle} />, label: t(i18n, "recipeServings"), value: servings });

    const strip = metas.length > 0 && (
        <div
            className="mb-6 grid grid-cols-2 gap-4 rounded-lg p-4 sm:flex sm:flex-wrap sm:gap-8"
            style={{ backgroundColor: "hsl(var(--muted, 0 0% 96%))", color: "hsl(var(--foreground))" }}
        >
            {metas.map((m, i) => <Meta key={i} {...m} />)}
        </div>
    );

    const ingTitle = pickTitle(ingredientsTitle, "recipeIngredients", i18n);

    if (!recipe) return null;

    const video = recipe.videoUrl ? resolveVideo(recipe.videoUrl) : null;
    const videoHref = safeLinkUrl(recipe.videoUrl);

    return (
        <div className={cn("max-w-none p-4")}>
            {recipe.intro && (
                <p className="mb-6 whitespace-pre-line text-lg leading-relaxed" style={BODY_STYLE}><RecipeText text={recipe.intro} /></p>
            )}
            <Photos urls={recipe.introPhotos} />
            {strip}
            <Ingredients groups={recipe.ingredientGroups} title={ingTitle} />
            <Photos urls={recipe.ingredientPhotos} />
            <Steps groups={recipe.stepGroups} title={pickTitle(stepsTitle, "recipeSteps", i18n)} />
            {recipe.notes && (
                <section className="mb-8">
                    <Heading>{pickTitle(notesTitle, "recipeNotes", i18n)}</Heading>
                    <p className="m-0 whitespace-pre-line leading-relaxed" style={BODY_STYLE}><RecipeText text={recipe.notes} /></p>
                </section>
            )}
            {video && (
                <section className="mb-8">
                    <Heading>{t(i18n, "recipeVideo")}</Heading>
                    {video.kind === "embed" ? (
                        <div className="relative w-full overflow-hidden rounded-lg" style={{ aspectRatio: "16 / 9" }}>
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
                            href={videoHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[44px] items-center underline"
                            style={{ color: "hsl(var(--primary))" }}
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
                                href={`/recipes?tag=${encodeURIComponent(tag)}`}
                                className="inline-flex min-h-[44px] items-center rounded-full px-4 text-sm"
                                style={{ backgroundColor: "hsl(var(--muted, 0 0% 96%))", color: "hsl(var(--foreground))" }}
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
