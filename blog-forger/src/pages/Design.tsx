import { useEffect, useMemo, useState } from "react";
import { Check, Loader2, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import {
  BASE_COLOR_KEYS, BODY_WEIGHTS, BLOG_PARTS, EXTRA_COLOR_KEYS, FONT_OPTIONS, blockParts,
  collectStyledBlocks, compileStyles, hexToHsl, hslToHex, pageStyle, resolveTheme, themeCssVars, themes,
  type ColorKey, type Design, type PartName,
} from "@style";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ComponentPreview } from "@/components/blog-builder/ComponentPreview";
import { COMPONENT_SCHEMA, mergeWithDefaults } from "@/components/blog-builder/schema";
import type { BlogComponent } from "@/components/blog-builder/types";
import { StyleControl } from "@/components/design/StyleControls";
import { readStyle, setStyle, withDesignStyles, type Screen } from "@/components/design/styleModel";
import { useSettings, useUpdateSettings, SETTINGS_QUERY_KEYS } from "@/hooks/useSettings";
import { useQueryClient } from "@tanstack/react-query";
import { settingsApi } from "@/lib/api";
import { cn } from "@/lib/utils";

const COLOR_LABELS: Record<ColorKey, string> = {
  primary: "Main (buttons)", secondary: "Second", background: "Page", text: "Text", accent: "Accent",
  card: "Cards", muted: "Soft areas", border: "Lines and borders",
};
const DERIVED: Record<(typeof EXTRA_COLOR_KEYS)[number], string> = { card: "--card", muted: "--muted", border: "--border" };
const SIZED: PartName[] = ["title", "text", "meta", "link", "button", "chip"];
/** A plain picture, so the example has photos without belonging to any blog. */
const SAMPLE_IMAGE =
  "data:image/svg+xml," +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3"><rect width="4" height="3" fill="#d4d4d8"/><circle cx="1.2" cy="1" r=".35" fill="#a1a1aa"/><path d="M0 3l1.6-1.4 1 .8L3.3 1.7 4 2.3V3z" fill="#a1a1aa"/></svg>');
/** Made-up content, only for the example beside the settings. */
const SAMPLES: [BlogComponent["type"], Record<string, unknown>][] = [
  ["page-header", { title: "Page title", description: "A line of introduction under the title." }],
  ["category-tags", { tags: [{ label: "First tag", link: "#" }, { label: "Second tag", link: "#" }] }],
  ["recipe-grid", { styles: { root: { base: { perRow: 2 } } }, showDate: true, recipes: [
    { title: "A post title", excerpt: "A short summary of the post.", category: "Category", date: "1 January", image: SAMPLE_IMAGE },
    { title: "Another post title", excerpt: "A short summary of the post.", category: "Category", date: "2 January", image: SAMPLE_IMAGE },
  ] }],
  ["newsletter", { title: "Newsletter title", subtitle: "What readers get when they sign up." }],
];

const pill = (active: boolean) =>
  cn("min-h-11 rounded-md border px-3 text-sm", active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background");

const Design = () => {
  const settings = useSettings();
  const update = useUpdateSettings();
  const qc = useQueryClient();
  // Changes saved as a draft in the builder are shown here too, so saving cannot drop them unseen.
  const pending = Boolean(settings.data?.designDraft);
  const saved = settings.data?.designDraft ?? settings.data?.design;
  const [edit, setEdit] = useState<{ design: Design; base: Design } | null>(null);
  const draft = edit?.design ?? null;
  const setDraft = (next: Design | null) =>
    setEdit((prev) => (next ? { design: next, base: prev?.base ?? saved ?? {} } : null));
  const [screen, setScreen] = useState<Screen>("base");
  const design = useMemo<Design>(() => draft ?? saved ?? {}, [draft, saved]);
  const theme = resolveTheme(design);
  const vars = themeCssVars(design);

  useEffect(() => {
    if (!draft) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [draft]);

  const samples = useMemo(
    () => SAMPLES.map(([type, props], order) => ({ id: `sample-${type}`, type, order, props: { ...mergeWithDefaults(type, {}), ...props } }) as BlogComponent),
    []
  );

  const setColor = (key: ColorKey, value: string | undefined) => {
    const colors = { ...design.colors };
    if (value) colors[key] = value;
    else delete colors[key];
    const next = { ...design, colors };
    if (!Object.keys(colors).length) delete next.colors;
    setDraft(next);
  };
  const setFont = (key: "heading" | "body" | "ui" | "bodyWeight", value: string | number | undefined) => {
    const fonts = { ...design.fonts } as Record<string, unknown>;
    if (value !== undefined) fonts[key] = value;
    else delete fonts[key];
    const next = { ...design, fonts: fonts as Design["fonts"] };
    if (!Object.keys(fonts).length) delete next.fonts;
    setDraft(next);
  };

  const save = async () => {
    try {
      await update.mutateAsync({ design, designBase: edit?.base ?? saved ?? {} });
      setDraft(null);
      toast.success("Design saved. It is live now.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the design");
    }
  };

  const discardPending = async () => {
    if (!confirm("Discard the design changes that were saved as a draft in the builder?")) return;
    try {
      qc.setQueryData(SETTINGS_QUERY_KEYS.detail(), await settingsApi.discardDesignDraft());
      setDraft(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not discard the changes");
    }
  };

  const colorRow = (key: ColorKey) => {
    const triplet = theme.colors[key] ?? vars[DERIVED[key as keyof typeof DERIVED]];
    return (
      <div key={key} className="flex min-h-11 items-center gap-3">
        <input
          type="color"
          aria-label={COLOR_LABELS[key]}
          className="h-11 w-14 shrink-0 cursor-pointer rounded-md border border-border bg-background p-1"
          value={hslToHex(triplet)}
          onChange={(e) => setColor(key, hexToHsl(e.target.value))}
        />
        <span className="flex-1 text-sm">{COLOR_LABELS[key]}</span>
        {design.colors?.[key] && (
          <Button variant="ghost" className="h-11" onClick={() => setColor(key, undefined)}>
            <RotateCcw className="mr-1 h-3.5 w-3.5" /> Reset
          </Button>
        )}
      </div>
    );
  };

  const typeStyles = Object.keys(design.types ?? {});
  const blogParts = BLOG_PARTS.filter((p) => design.parts?.[p.name]);

  return (
    <AdminLayout title="Design" subtitle="Colours, fonts and text sizes for the whole blog">
      {settings.isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : settings.isError ? (
        <p className="text-sm text-destructive">Could not load the design. Reload the page to try again.</p>
      ) : (
        <div className="grid gap-6 pb-24 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="space-y-6">
            <p className="text-sm text-muted-foreground">
              This applies to every page, and saving here makes it live at once. To change one block differently, open it in the
              Blog Builder and use its Style tab.
            </p>
            {pending && (
              <div role="status" className="rounded-lg border-2 border-amber-500 bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">
                <p className="mb-2">
                  Style changes saved as a draft in the Blog Builder are shown here and are not live yet. "Save and make live"
                  publishes them together with your changes.
                </p>
                <Button variant="outline" className="h-11 bg-background text-foreground" onClick={discardPending}>
                  Discard the draft changes
                </Button>
              </div>
            )}

            <Card>
              <CardHeader><CardTitle>Starting point</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {themes.map((t) => {
                    const active = theme.id === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          const next: Design = { ...design, preset: t.id };
                          delete next.colors;
                          delete next.fonts;
                          setDraft(next);
                        }}
                        className={cn("rounded-lg border-2 p-3 text-left", active ? "border-primary" : "border-border")}
                        style={{ backgroundColor: `hsl(${t.colors.background})`, color: `hsl(${t.colors.text})` }}
                      >
                        <span className="flex items-center justify-between text-sm font-medium">
                          {t.name} {active && <Check className="h-4 w-4" />}
                        </span>
                        <span className="mt-2 flex gap-1">
                          {[t.colors.primary, t.colors.accent, t.colors.secondary].map((c, i) => (
                            <span key={i} className="h-4 w-4 rounded-full border border-black/10" style={{ backgroundColor: `hsl(${c})` }} />
                          ))}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-muted-foreground">Choosing one replaces the colours and fonts below. Text sizes and block styles stay.</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Colours</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {BASE_COLOR_KEYS.map(colorRow)}
                <details>
                  <summary className="flex min-h-11 cursor-pointer items-center text-sm text-muted-foreground">More colours</summary>
                  <div className="space-y-3">{EXTRA_COLOR_KEYS.map(colorRow)}</div>
                </details>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Fonts</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {([["heading", "Headings"], ["body", "Body text"], ["ui", "Menus and labels"]] as const).map(([key, label]) => (
                  <label key={key} className="block space-y-1 text-sm font-medium">
                    {label}
                    <select
                      className="h-11 w-full rounded-md border border-input bg-background px-3 text-base font-normal"
                      value={design.fonts?.[key] ?? ""}
                      onChange={(e) => setFont(key, e.target.value || undefined)}
                    >
                      <option value="">From the starting point</option>
                      {FONT_OPTIONS.map((f) => (
                        <option key={f.key} value={f.key}>{f.label}</option>
                      ))}
                    </select>
                  </label>
                ))}
                <label className="block space-y-1 text-sm font-medium">
                  Body text thickness
                  <select
                    className="h-11 w-full rounded-md border border-input bg-background px-3 text-base font-normal"
                    value={design.fonts?.bodyWeight ?? ""}
                    onChange={(e) => setFont("bodyWeight", e.target.value ? Number(e.target.value) : undefined)}
                  >
                    <option value="">From the starting point</option>
                    {BODY_WEIGHTS.map((w) => (
                      <option key={w} value={w}>{w}{w === 300 ? " (light)" : w === 400 ? " (normal)" : w === 700 ? " (bold)" : ""}</option>
                    ))}
                  </select>
                </label>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Text sizes</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-2">
                  <button type="button" className={cn(pill(screen === "base"), "flex-1")} onClick={() => setScreen("base")}>All screens</button>
                  <button type="button" className={cn(pill(screen === "wide"), "flex-1")} onClick={() => setScreen("wide")}>Computer only</button>
                </div>
                {BLOG_PARTS.filter((p) => SIZED.includes(p.name)).map((p) => (
                  <details key={p.name} className="border-t border-border">
                    <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-medium">
                      {p.label}
                      <span className="text-muted-foreground">
                        {readStyle(design.parts, p.name, screen, "fontSize") ? `${readStyle(design.parts, p.name, screen, "fontSize")}px` : "Default"}
                      </span>
                    </summary>
                    <div className="pb-3">
                      <StyleControl
                        prop="fontSize"
                        design={design}
                        value={readStyle(design.parts, p.name, screen, "fontSize")}
                        onChange={(v) => setDraft(withDesignStyles(design, null, setStyle(design.parts, p.name, screen, "fontSize", v)))}
                      />
                    </div>
                  </details>
                ))}
              </CardContent>
            </Card>

            {(typeStyles.length > 0 || blogParts.length > 0) && (
              <Card>
                <CardHeader><CardTitle>Changes made in the builder</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  {blogParts.map((p) => (
                    <div key={p.name} className="flex min-h-11 items-center justify-between gap-2 text-sm">
                      <span>{p.label}, everywhere</span>
                      <Button
                        variant="outline"
                        className="h-11"
                        onClick={() => {
                          const parts = { ...design.parts };
                          delete parts[p.name];
                          setDraft(withDesignStyles(design, null, Object.keys(parts).length ? parts : undefined));
                        }}
                      >
                        Reset
                      </Button>
                    </div>
                  ))}
                  {typeStyles.map((type) => (
                    <div key={type} className="flex min-h-11 items-center justify-between gap-2 text-sm">
                      <span>
                        All {COMPONENT_SCHEMA[type as BlogComponent["type"]]?.label ?? type} blocks
                        <span className="block text-xs text-muted-foreground">
                          {blockParts(type).filter((p) => design.types?.[type]?.[p.name]).map((p) => p.label).join(", ")}
                        </span>
                      </span>
                      <Button variant="outline" className="h-11" onClick={() => setDraft(withDesignStyles(design, type, undefined))}>
                        Reset
                      </Button>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>

          <div className="space-y-2 xl:sticky xl:top-4 xl:self-start">
            <h2 className="text-sm font-semibold">Example</h2>
            <div className="pointer-events-none overflow-hidden rounded-lg border border-border" style={pageStyle(design)}>
              <style>{compileStyles(design, collectStyledBlocks(samples), screen === "wide" ? "wide" : "phone")}</style>
              {samples.map((component) => (
                <ComponentPreview key={component.id} component={component} isSelected={false} />
              ))}
            </div>
          </div>

          <div className="fixed inset-x-0 bottom-0 z-30 flex justify-end gap-2 border-t border-border bg-background/95 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur">
            <Button variant="outline" className="h-11" disabled={!draft} onClick={() => setDraft(null)}>
              Undo changes
            </Button>
            <Button className="h-11" disabled={(!draft && !pending) || update.isPending} onClick={save}>
              {update.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Save and make live
            </Button>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default Design;
