import DOMPurify from "dompurify";
import { Clock, Play, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import type { LegacyRecipe, Recipe } from "@/lib/recipe";
import { SAMPLE_RECIPE } from "@/lib/sampleData";

export interface RecipeDetailsProps {
  recipe?: Recipe;
  legacy?: LegacyRecipe;
  ingredientsTitle?: string;
  stepsTitle?: string;
  notesTitle?: string;
  showTimes?: boolean;
}

const heading = "text-xl font-bold mb-3";
const headingStyle = { fontFamily: "var(--font-heading, serif)", color: "hsl(var(--foreground))" };

const minutesLabel = (m: number) =>
  m >= 60 ? `${Math.floor(m / 60)} ч${m % 60 ? ` ${m % 60} мин` : ""}` : `${m} мин`;

const Title = ({ children }: { children: string }) =>
  children ? (
    <h3 className={heading} style={headingStyle}>
      {children}
    </h3>
  ) : null;

const isEmptyLegacy = (l: LegacyRecipe) =>
  !l.ingredients.length && !l.html.trim() && !l.prepTime && !l.servings;

/** Builder preview of the recipe block. Matches the public renderer's markup. */
export const RecipeDetails = ({
  recipe,
  legacy,
  ingredientsTitle = "Необходими продукти",
  stepsTitle = "Начин на приготвяне",
  notesTitle = "Бележки",
  showTimes = true,
}: RecipeDetailsProps) => {
  // Nothing to show yet: preview with a sample so the layout is visible.
  const shown = recipe ?? (legacy && !isEmptyLegacy(legacy) ? undefined : SAMPLE_RECIPE);
  const muted = { color: "hsl(var(--foreground) / 0.85)" };

  if (!shown && legacy) {
    return (
      <div className="px-4 py-6 max-w-2xl mx-auto space-y-6">
        {showTimes && (legacy.prepTime || legacy.servings) && (
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm" style={muted}>
            {legacy.prepTime && (
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4" /> {legacy.prepTime}
              </span>
            )}
            {legacy.servings && (
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4" /> {legacy.servings}
              </span>
            )}
          </div>
        )}
        {legacy.ingredients.length > 0 && (
          <section>
            <Title>{ingredientsTitle}</Title>
            <ul className="space-y-2">
              {legacy.ingredients.map((item, i) => (
                <li key={i} className="flex items-start gap-3 text-sm" style={muted}>
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: "hsl(var(--primary))" }} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {legacy.html.trim() && (
          <div
            className="prose dark:prose-invert max-w-none"
            dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(legacy.html) }}
          />
        )}
      </div>
    );
  }

  const r = shown as Recipe;
  const strip = [
    r.prepMinutes ? { label: "Подготовка", value: minutesLabel(r.prepMinutes), icon: Clock } : null,
    r.cookMinutes ? { label: "Готвене", value: minutesLabel(r.cookMinutes), icon: Clock } : null,
    r.servings ? { label: "Порции", value: r.servings, icon: Users } : null,
  ].filter((x): x is NonNullable<typeof x> => x !== null);
  let stepNo = 0;

  return (
    <div className="px-4 py-6 max-w-2xl mx-auto space-y-8">
      {r.intro && (
        <p className="text-base leading-relaxed whitespace-pre-line" style={muted}>
          {r.intro}
        </p>
      )}

      {showTimes && strip.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {strip.map((s) => (
            <div key={s.label} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
              <s.icon className="h-4 w-4" style={{ color: "hsl(var(--primary))" }} />
              <span className="text-muted-foreground">{s.label}</span>
              <span className="font-medium">{s.value}</span>
            </div>
          ))}
        </div>
      )}

      {r.ingredientGroups.length > 0 && (
        <section>
          <Title>{ingredientsTitle}</Title>
          <div className="space-y-4">
            {r.ingredientGroups.map((g, gi) => (
              <div key={gi}>
                {g.title && <h4 className="font-semibold mb-2">{g.title}</h4>}
                <ul className="space-y-2">
                  {g.items.map((item, i) => (
                    <li key={i} className="flex items-start gap-3 text-sm" style={muted}>
                      <input type="checkbox" className="mt-0.5 h-4 w-4 flex-shrink-0" aria-label={item} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {r.stepGroups.length > 0 && (
        <section>
          <Title>{stepsTitle}</Title>
          <div className="space-y-5">
            {r.stepGroups.map((g, gi) => (
              <div key={gi}>
                {g.title && <h4 className="font-semibold mb-2">{g.title}</h4>}
                <ol className="space-y-4">
                  {g.steps.map((step, i) => {
                    stepNo += 1;
                    return (
                      <li key={i} className="flex gap-3">
                        <span
                          className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-sm font-semibold"
                          style={{ backgroundColor: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }}
                        >
                          {stepNo}
                        </span>
                        <div className="min-w-0 flex-1 space-y-2">
                          {step.text && (
                            <p className="text-sm leading-relaxed whitespace-pre-line" style={muted}>
                              {step.text}
                            </p>
                          )}
                          {step.image && (
                            <img src={step.image} alt="" className="w-full rounded-lg object-cover" loading="lazy" />
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))}
          </div>
        </section>
      )}

      {r.notes && (
        <section className="rounded-lg bg-muted/50 p-4">
          <Title>{notesTitle}</Title>
          <p className="text-sm leading-relaxed whitespace-pre-line" style={muted}>
            {r.notes}
          </p>
        </section>
      )}

      {r.videoUrl && (
        <div className="flex aspect-video items-center justify-center rounded-lg bg-muted">
          <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
            <Play className="h-5 w-5" /> Видео
          </span>
        </div>
      )}

      {r.photos.length > 0 && (
        <div className={cn("grid gap-3", r.photos.length > 1 ? "grid-cols-2" : "grid-cols-1")}>
          {r.photos.map((src, i) => (
            <img key={i} src={src} alt="" className="w-full rounded-lg object-cover" loading="lazy" />
          ))}
        </div>
      )}
    </div>
  );
};
