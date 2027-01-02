import { useState } from "react";
import { BlogComponent } from "./types";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Trash2, Plus, Minus, ImageIcon, ChevronUp, ChevronDown, Link2 } from "lucide-react";
import { pagesLabel, type SharedInfo } from "./sharedBlocks";
import { RichTextEditor } from "./RichTextEditor";
import { blockParts, type BlockStyle } from "@style";
import { StyleEditor, type StyleEditorProps } from "@/components/design/StyleEditor";
import { SizePanel } from "@/components/design/SizePanel";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { MediaPicker } from "@/components/media/MediaPicker";
import {
  COMPONENT_SCHEMA,
  VISIBILITY_FIELDS,
  mergeWithDefaults,
  getByPath,
  setByPath,
  isQueryComponent,
  getBinding,
  getBindTargets,
  type FieldDef,
  type ListFieldDef,
  type Binding,
  type BindAccept,
} from "./schema";
import type { CollectionField, CollectionFieldType } from "@/lib/api/types";

export interface BindingContext {
  /** Fields of the collection this page templates (empty if none). */
  fields: CollectionField[];
  /** All collections, for query components to target by slug. */
  collections: { slug: string; name: string }[];
  /** Set only on an archive template, where "current collection" is meaningful.
   *  Elsewhere, dynamic components default to a concrete collection. */
  currentCollectionSlug?: string;
  /** True on a single-entry template: blocks can take values from the post. */
  hasEntry?: boolean;
  /** List/grid components on this page that a pagination control can drive. */
  paginatable: { id: string; label: string }[];
  /** Categories of the preview collection, for the "one chosen category" picker. */
  categories?: { slug: string; name: string }[];
}

interface PropertyPanelProps {
  component: BlogComponent | null;
  onUpdate: (id: string, props: Record<string, unknown>) => void;
  onDelete: (id: string) => void;
  bindingContext?: BindingContext;
  /** Mobile drawer only: shows a "Done" button that closes the drawer. */
  onDone?: () => void;
  /** What the Style tab needs; without it only content settings are shown. */
  styling?: StyleEditorProps;
  /** Set when the selected block is linked to a shared block. */
  shared?: { info: SharedInfo; changed: boolean } | null;
  /** Turns the selected block into a shared one (asks for a name first). */
  onMakeShared?: () => void;
  /** Opens renaming and deleting of the selected block's shared block. */
  onManageShared?: () => void;
  /** Detaches the selected block from its shared block; it keeps its current look. */
  onMakeIndependent?: () => void;
}

const SectionLabel = ({ label }: { label: string }) => (
  <div className="flex items-center gap-2">
    <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
      {label}
    </span>
    <Separator className="flex-1" />
  </div>
);

// Entry field types that can feed each kind of bindable prop.
const SCALAR_FIELD_TYPES: CollectionFieldType[] = [
  "text",
  "textarea",
  "richtext",
  "number",
  "boolean",
  "select",
  "date",
];

const ACCEPTED_FIELD_TYPES: Record<BindAccept, CollectionFieldType[]> = {
  scalar: SCALAR_FIELD_TYPES,
  image: ["image"],
  list: ["list"],
};

export const PropertyPanel = ({
  component,
  onUpdate,
  onDelete,
  bindingContext,
  onDone,
  styling,
  shared,
  onMakeShared,
  onMakeIndependent,
  onManageShared,
}: PropertyPanelProps) => {
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [mediaTarget, setMediaTarget] = useState<string>("");
  const [tab, setTab] = useState<"content" | "style">("content");

  if (!component) {
    return (
      <div className="h-full flex items-center justify-center text-muted-foreground text-sm p-4 text-center">
        <p>Select a component to edit its properties</p>
      </div>
    );
  }

  const schema = COMPONENT_SCHEMA[component.type];
  // Merge over defaults so controls always reflect a complete prop set.
  const props = mergeWithDefaults(component.type, component.props);

  const setPath = (path: string, value: unknown) => {
    onUpdate(component.id, setByPath(props, path, value));
  };

  const openMedia = (path: string) => {
    setMediaTarget(path);
    setShowMediaPicker(true);
  };

  const renderField = (field: FieldDef, pathPrefix = "") => {
    const path = pathPrefix ? `${pathPrefix}.${field.key}` : field.key;
    const value = getByPath(props, path);

    switch (field.control) {
      case "text":
        return (
          <div className="space-y-2" key={path}>
            <Label>{field.label}</Label>
            <Input
              value={(value as string) ?? ""}
              placeholder={field.placeholder}
              onChange={(e) => setPath(path, e.target.value)}
            />
            {field.help && <p className="text-xs text-muted-foreground">{field.help}</p>}
          </div>
        );

      case "textarea":
        return (
          <div className="space-y-2" key={path}>
            <Label>{field.label}</Label>
            <Textarea
              value={(value as string) ?? ""}
              placeholder={field.placeholder}
              rows={3}
              onChange={(e) => setPath(path, e.target.value)}
            />
          </div>
        );

      case "richtext":
        return (
          <div className="space-y-2" key={path}>
            <Label>{field.label}</Label>
            <RichTextEditor
              content={(value as string) ?? ""}
              onChange={(html) => setPath(path, html)}
            />
          </div>
        );

      case "number":
        return (
          <div className="space-y-2" key={path}>
            <Label>{field.label}</Label>
            <Input
              type="number"
              value={value === undefined || value === null ? "" : String(value)}
              min={field.min}
              max={field.max}
              step={field.step}
              onChange={(e) =>
                setPath(path, e.target.value === "" ? undefined : Number(e.target.value))
              }
            />
          </div>
        );

      case "slider": {
        const num = typeof value === "number" ? value : field.min ?? 0;
        const min = field.min ?? 0;
        const max = field.max ?? 100;
        const step = field.step ?? 1;
        const set = (n: number) => {
          if (Number.isFinite(n)) setPath(path, Math.min(max, Math.max(min, Math.round(n * 100) / 100)));
        };
        return (
          <div className="space-y-2" key={path}>
            <div className="flex items-center justify-between">
              <Label>{field.label}</Label>
              <span className="text-xs text-muted-foreground">
                {num}
                {field.unit ?? ""}
              </span>
            </div>
            <Slider value={[num]} min={min} max={max} step={step} onValueChange={(v) => set(v[0])} className="py-4" />
            <div className="flex items-center justify-center gap-2">
              <Button type="button" variant="outline" className="h-11 w-11 p-0" aria-label={`Decrease ${field.label}`} onClick={() => set(num - step)}>
                <Minus className="h-4 w-4" />
              </Button>
              <Input
                type="number"
                inputMode="decimal"
                aria-label={`${field.label}, exact value`}
                className="h-11 w-24 text-center"
                min={min}
                max={max}
                step={step}
                value={num}
                onChange={(e) => e.target.value !== "" && set(Number(e.target.value))}
              />
              <Button type="button" variant="outline" className="h-11 w-11 p-0" aria-label={`Increase ${field.label}`} onClick={() => set(num + step)}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>
        );
      }

      case "select":
        return (
          <div className="space-y-2" key={path}>
            <Label>{field.label}</Label>
            <Select
              value={value === undefined || value === null ? "" : String(value)}
              onValueChange={(v) => {
                const match = field.options.find((o) => String(o.value) === v);
                setPath(path, match ? match.value : v);
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {field.options.map((o) => (
                  <SelectItem key={String(o.value)} value={String(o.value)}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        );

      case "color": {
        const color = (value as string) || "";
        return (
          <div className="space-y-2" key={path}>
            <Label>{field.label}</Label>
            <div className="flex gap-2">
              <Input
                type="color"
                value={color || "#000000"}
                onChange={(e) => setPath(path, e.target.value)}
                className="w-16 h-10 cursor-pointer p-1"
              />
              <Input
                value={color}
                placeholder="e.g. #111111 or empty for theme"
                onChange={(e) => setPath(path, e.target.value)}
                className="flex-1"
              />
              {color && (
                <Button variant="ghost" size="sm" onClick={() => setPath(path, "")}>
                  Clear
                </Button>
              )}
            </div>
          </div>
        );
      }

      case "switch":
        return (
          <div className="flex items-center justify-between gap-3 py-1" key={path}>
            <div>
              <Label>{field.label}</Label>
              {field.help && (
                <p className="text-xs text-muted-foreground mt-0.5">{field.help}</p>
              )}
            </div>
            <Switch
              checked={Boolean(value)}
              onCheckedChange={(checked) => setPath(path, checked)}
            />
          </div>
        );

      case "image":
        return (
          <div className="space-y-2" key={path}>
            <Label>{field.label}</Label>
            {value ? (
              <img
                src={value as string}
                alt=""
                className="w-full h-32 object-cover rounded-md border"
              />
            ) : null}
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1 h-11"
                onClick={() => openMedia(path)}
              >
                <ImageIcon className="h-4 w-4 mr-2" />
                {value ? "Change image" : "Choose image"}
              </Button>
              {value ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="h-11 w-11 p-0 text-destructive"
                  aria-label="Remove image"
                  onClick={() => setPath(path, "")}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              ) : null}
            </div>
            <details className="text-xs text-muted-foreground">
              <summary className="cursor-pointer py-2">Use an image link instead</summary>
              <Input
                value={(value as string) ?? ""}
                placeholder="https://..."
                onChange={(e) => setPath(path, e.target.value)}
                className="h-11"
              />
            </details>
          </div>
        );

      case "list":
        // Called as a function (not <ListEditor/>) so the list keeps its identity
        // between renders; otherwise inputs inside lose focus on every keystroke.
        return <div key={path}>{ListEditor({ field, path })}</div>;

      default:
        return null;
    }
  };

  const ListEditor = ({ field, path }: { field: ListFieldDef; path: string }) => {
    const items = (getByPath(props, path) as Record<string, unknown>[]) || [];

    const update = (next: Record<string, unknown>[]) => setPath(path, next);

    return (
      <div className="space-y-2">
        <Label>{field.label}</Label>
        <div className="space-y-3">
          {items.map((item, index) => (
            <div key={index} className="rounded-lg border border-border p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground truncate">
                  {field.itemLabel ? field.itemLabel(item, index) : `Item ${index + 1}`}
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-10 w-10"
                    aria-label="Move up"
                    disabled={index === 0}
                    onClick={() => {
                      const next = [...items];
                      [next[index - 1], next[index]] = [next[index], next[index - 1]];
                      update(next);
                    }}
                  >
                    <ChevronUp className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-10 w-10"
                    aria-label="Move down"
                    disabled={index === items.length - 1}
                    onClick={() => {
                      const next = [...items];
                      [next[index + 1], next[index]] = [next[index], next[index + 1]];
                      update(next);
                    }}
                  >
                    <ChevronDown className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-10 w-10 text-destructive"
                    aria-label="Remove"
                    onClick={() => update(items.filter((_, i) => i !== index))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              {field.itemFields.map((sub) => renderField(sub, `${path}.${index}`))}
            </div>
          ))}
        </div>
        <Button
          variant="outline"
          size="default"
          className="w-full h-11"
          onClick={() => update([...items, field.newItem()])}
        >
          <Plus className="h-4 w-4 mr-2" />
          {field.addLabel ?? "Add item"}
        </Button>
      </div>
    );
  };

  const binding = getBinding(component.props);
  // On a list template a block with no data source is filled automatically.
  const isAutomatic =
    isQueryComponent(component.type) &&
    (binding?.mode === "query" || (!binding && Boolean(bindingContext?.currentCollectionSlug)));

  const setBinding = (next: Binding | undefined) => {
    // Lists keep an explicit "static": without it a list template fills the
    // block automatically again and overwrites what was typed.
    if (!next || (next.mode === "static" && !isQueryComponent(component.type))) {
      const { binding: _drop, ...rest } = props;
      onUpdate(component.id, rest);
      return;
    }
    onUpdate(component.id, { ...props, binding: next });
  };

  const renderBindingControls = () => {
    if (!bindingContext) return null;
    const type = component.type;
    const query = isQueryComponent(type);
    const targets = getBindTargets(type);

    // Field binding UI (values from the current entry) for non-query components.
    if (!query) {
      // Without a post being shown there is nothing to take values from (a
      // block already linked keeps the selector, so it can be unlinked).
      if (!bindingContext.hasEntry && binding?.mode !== "field") return null;
      if (type === "recipe-details") {
        return (
          <div className="space-y-2">
            <SectionLabel label="Data source" />
            <p className="text-xs text-muted-foreground">
              Filled in automatically from the recipe being shown. Edit the
              recipe itself under Collections.
            </p>
          </div>
        );
      }
      if (type === "post-meta") {
        return (
          <div className="space-y-2">
            <SectionLabel label="Data source" />
            <p className="text-xs text-muted-foreground">
              Categories and date come from the post being shown, the author
              name from Settings.
            </p>
          </div>
        );
      }

      if (targets.length === 0) return null;

      const fieldMode = binding?.mode === "field" ? "field" : "static";
      const fieldsMap: Record<string, string> =
        binding?.fields ??
        (binding?.field && targets[0] ? { [targets[0].prop]: binding.field } : {});

      const setTargetField = (prop: string, fieldKey: string) => {
        const next = { ...fieldsMap };
        if (fieldKey) next[prop] = fieldKey;
        else delete next[prop];
        if (Object.keys(next).length === 0) {
          setBinding(undefined);
          return;
        }
        setBinding({ mode: "field", fields: next });
      };

      const optionsFor = (accepts: BindAccept) => {
        const specials =
          accepts === "scalar"
            ? [
                { label: "Entry title", value: "title" },
                { label: "Entry excerpt", value: "excerpt" },
              ]
            : [];
        const allowed = ACCEPTED_FIELD_TYPES[accepts];
        return [
          ...specials,
          ...bindingContext.fields
            .filter((f) => allowed.includes(f.type))
            .map((f) => ({ label: f.label, value: f.key })),
        ];
      };

      return (
        <div className="space-y-3">
          <SectionLabel label="Data source" />
          <div className="space-y-2">
            <Label>Content</Label>
            <Select
              value={fieldMode}
              onValueChange={(v) =>
                setBinding(v === "field" ? { mode: "field", fields: {} } : undefined)
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="static">Static (authored here)</SelectItem>
                <SelectItem value="field">From current entry</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {fieldMode === "field" &&
            targets.map((t) => {
              const opts = optionsFor(t.accepts);
              return (
                <div className="space-y-2" key={t.prop}>
                  <Label>{t.label}</Label>
                  {opts.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No compatible entry fields.
                    </p>
                  ) : (
                    <Select
                      value={fieldsMap[t.prop] ?? "__static__"}
                      onValueChange={(v) =>
                        setTargetField(t.prop, v === "__static__" ? "" : v)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Static" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__static__">Static</SelectItem>
                        {opts.map((o) => (
                          <SelectItem key={o.value} value={o.value}>
                            {o.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
              );
            })}
        </div>
      );
    }

    // Query binding UI (a list of entries/categories).
    const mode = isAutomatic ? "query" : "static";
    const q = binding?.query ?? {};
    const setQuery = (patch: Partial<NonNullable<Binding["query"]>>) =>
      setBinding({ mode: "query", query: { ...q, ...patch } });

    const isCategoryComponent = type === "category-cards" || type === "category-tags";
    const isPagination = type === "pagination";
    const isPopular = type === "popular-recipes";

    // Pagination pages one list/grid on the page, using that list's own
    // "How many to show" as the number of items per page.
    if (isPagination) {
      const targets = bindingContext.paginatable;
      return (
        <div className="space-y-3">
          <SectionLabel label="Data source" />
          <div className="space-y-2">
            <Label>Which list does it page?</Label>
            <Select
              value={q.target ?? "__auto__"}
              onValueChange={(v) =>
                setBinding({
                  mode: "query",
                  query: v === "__auto__" ? {} : { target: v },
                })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__auto__">Automatic (first list on the page)</SelectItem>
                {targets.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {targets.length === 0
                ? "Add a recipe grid or list to this page first. "
                : ""}
              Pages are hidden on the live site when everything fits on one page.
              The number of recipes per page is set on the list itself.
            </p>
          </div>
        </div>
      );
    }

    const categoryOptions = bindingContext.categories ?? [];
    const sortValue =
      (q.orderBy ?? "publishedOn") === "title"
        ? (q.order ?? "asc") === "asc" ? "title-asc" : "title-desc"
        : (q.order ?? "desc") === "desc" ? "new" : "old";
    const setSort = (v: string) =>
      setQuery(
        v === "new"
          ? { orderBy: "publishedOn", order: "desc" }
          : v === "old"
            ? { orderBy: "publishedOn", order: "asc" }
            : { orderBy: "title", order: v === "title-asc" ? "asc" : "desc" }
      );

    return (
      <div className="space-y-3">
        <SectionLabel label="Data source" />
        <div className="space-y-2">
          <Label>Content</Label>
          <Select
            value={mode}
            onValueChange={(v) =>
              setBinding(
                v === "query"
                  ? { mode: "query", query: isCategoryComponent || isPopular ? {} : { limit: 12 } }
                  : { mode: "static" }
              )
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="query">Automatic (from my blog)</SelectItem>
              <SelectItem value="static">Manual (I type the items)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {mode === "query" && (
          <>
            {bindingContext.collections.length > 1 && (
              <div className="space-y-2">
                <Label>Take from</Label>
                <Select
                  value={q.collection ?? "__current__"}
                  onValueChange={(v) =>
                    setQuery({ collection: v === "__current__" ? undefined : v })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__current__">Automatic</SelectItem>
                    {bindingContext.collections.map((c) => (
                      <SelectItem key={c.slug} value={c.slug}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {!isCategoryComponent && (
              <>
                <div className="space-y-2">
                  <Label>Which category</Label>
                  <Select
                    value={
                      q.category === undefined || q.category === null
                        ? "__none__"
                        : q.category === "current"
                          ? "current"
                          : "specific"
                    }
                    onValueChange={(v) =>
                      setQuery({
                        category:
                          v === "__none__"
                            ? null
                            : v === "current"
                              ? "current"
                              : categoryOptions[0]?.slug ?? "",
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">All recipes</SelectItem>
                      <SelectItem value="current">The category of this page</SelectItem>
                      <SelectItem value="specific">One chosen category</SelectItem>
                    </SelectContent>
                  </Select>
                  {q.category !== undefined &&
                    q.category !== null &&
                    q.category !== "current" &&
                    (categoryOptions.length > 0 ? (
                      <Select
                        value={(q.category as string) || undefined}
                        onValueChange={(v) => setQuery({ category: v })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Choose a category" />
                        </SelectTrigger>
                        <SelectContent>
                          {categoryOptions.map((c) => (
                            <SelectItem key={c.slug} value={c.slug}>
                              {c.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        value={q.category as string}
                        placeholder="category-slug"
                        onChange={(e) => setQuery({ category: e.target.value })}
                      />
                    ))}
                </div>

                <div className="space-y-2">
                  <Label>Order</Label>
                  <Select value={sortValue} onValueChange={setSort}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="new">Newest first</SelectItem>
                      <SelectItem value="old">Oldest first</SelectItem>
                      <SelectItem value="title-asc">Title A to Z</SelectItem>
                      <SelectItem value="title-desc">Title Z to A</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            {isCategoryComponent && (
              <div className="flex min-h-11 items-center justify-between gap-3">
                <Label htmlFor="include-subcategories">Show subcategories too</Label>
                <Switch
                  id="include-subcategories"
                  checked={Boolean(q.includeSubcategories)}
                  onCheckedChange={(v) => setQuery({ includeSubcategories: v || undefined })}
                />
              </div>
            )}

            {!isPopular && (
              <div className="space-y-2">
                <Label>{isCategoryComponent ? "How many to show" : "How many per page"}</Label>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={100}
                  value={q.limit ?? ""}
                  placeholder={isCategoryComponent ? "All" : "12"}
                  onChange={(e) => {
                    const n = Math.floor(Number(e.target.value));
                    setQuery({ limit: n > 0 ? Math.min(n, 100) : undefined });
                  }}
                />
                <p className="text-xs text-muted-foreground">
                  {isCategoryComponent
                    ? "Leave empty to show every category."
                    : "Add a Pagination block below to let visitors see the rest."}
                </p>
              </div>
            )}
          </>
        )}
      </div>
    );
  };

  const contentFields = schema?.fields ?? [];
  // In automatic mode the hand-typed item lists are replaced by live data, so
  // hide them rather than show settings that do nothing.
  // Likewise for post details that the post being shown overwrites.
  const filledFromEntry =
    component.type === "post-meta" && bindingContext?.hasEntry && binding?.mode !== "static";
  const replaced = [
    ...(isAutomatic ? ["tags", "categories", "recipes", "posts"] : []),
    ...(filledFromEntry ? ["category", "author", "date"] : []),
  ];
  const visibleContentFields = contentFields.filter((f) => !replaced.includes(f.key));
  const allFields: FieldDef[] = [...visibleContentFields, ...VISIBILITY_FIELDS];

  // Preserve first-seen group order.
  const groups: string[] = [];
  for (const f of allFields) {
    const g = f.group ?? "Content";
    if (!groups.includes(g)) groups.push(g);
  }

  return (
    <div className="h-full flex flex-col">
      <div className="p-3 lg:p-4 border-b border-border flex items-center justify-between gap-2">
        <h3 className="font-semibold text-foreground truncate">
          {schema?.label ?? component.type}
        </h3>
        <div className="flex items-center gap-2 shrink-0">
          {onDone && (
            <Button size="sm" className="h-11 px-4 lg:hidden" onClick={onDone}>
              Done
            </Button>
          )}
          <Button
            size="sm"
            variant="destructive"
            className="h-11 w-11 p-0 lg:h-9 lg:w-auto lg:px-3"
            aria-label="Delete block"
            onClick={() => onDelete(component.id)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
      {styling && blockParts(component.type).length > 0 && (
        <div className="flex gap-1 border-b border-border bg-muted p-1" role="tablist">
          {(["content", "style"] as const).map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`min-h-11 flex-1 rounded-md text-sm ${tab === id ? "bg-background font-medium shadow-sm" : "text-muted-foreground"}`}
            >
              {id === "content" ? "Content" : "Style"}
            </button>
          ))}
        </div>
      )}
      <ScrollArea className="flex-1 min-h-0">
        <div className="p-4 space-y-5 pb-24 lg:pb-4">
          {shared && tab === "style" ? (
            <p className="flex items-center gap-2 text-sm font-medium text-violet-700 dark:text-violet-300">
              <Link2 className="h-4 w-4 shrink-0" />
              Shared - changes show on {pagesLabel(shared.info.pageCount)}
            </p>
          ) : shared ? (
            <div className="rounded-lg border-2 border-violet-500 bg-violet-50 p-3 space-y-2 text-sm text-violet-950 dark:bg-violet-950/30 dark:text-violet-100">
              <p className="flex items-center gap-2 font-semibold">
                <Link2 className="h-4 w-4 shrink-0" />
                Shared - on {pagesLabel(shared.info.pageCount)}
              </p>
              <p>
                <span className="font-medium">{shared.info.name}</span> is one block used on{" "}
                {pagesLabel(shared.info.pageCount)}. What you change here changes on{" "}
                {shared.info.pageCount === 1 ? "this page" : "all of them"} when you publish
                {shared.changed ? " (you have unsaved changes to it)" : ""}.
              </p>
              {onManageShared && (
                <Button variant="outline" className="h-11 w-full bg-background" onClick={onManageShared}>
                  Rename or delete this shared block
                </Button>
              )}
              {onMakeIndependent && (
                <Button variant="outline" className="h-11 w-full bg-background" onClick={onMakeIndependent}>
                  Make independent (stop sharing)
                </Button>
              )}
            </div>
          ) : (
            onMakeShared &&
            tab === "content" &&
            component.type !== "two-column-layout" && (
              <Button variant="outline" className="h-11 w-full border-violet-500/60 text-violet-700 dark:text-violet-300" onClick={onMakeShared}>
                <Link2 className="mr-2 h-4 w-4" /> Make shared
              </Button>
            )
          )}
          {tab === "style" && styling ? (
            <StyleEditor
              key={component.id}
              {...styling}
              block={{
                id: component.id,
                type: component.type,
                label: schema?.label ?? component.type,
                styles: component.props.styles as BlockStyle | undefined,
              }}
              onBlockStyles={(styles) => setPath("styles", styles)}
            />
          ) : (
          <>
          {styling && (
            <SizePanel
              key={component.id}
              {...styling}
              block={{
                id: component.id,
                type: component.type,
                label: schema?.label ?? component.type,
                styles: component.props.styles as BlockStyle | undefined,
              }}
              onBlockStyles={(styles) => setPath("styles", styles)}
            />
          )}
          {renderBindingControls()}
          {groups.map((group) => {
            const fields = allFields.filter((f) => (f.group ?? "Content") === group);
            if (fields.length === 0) return null;
            return (
              <div key={group} className="space-y-4">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {group}
                  </span>
                  <Separator className="flex-1" />
                </div>
                {fields.map((f) => renderField(f))}
              </div>
            );
          })}
          {contentFields.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No content properties for this component.
            </p>
          )}
          </>
          )}
        </div>
      </ScrollArea>

      <MediaPicker
        open={showMediaPicker}
        onClose={() => setShowMediaPicker(false)}
        type="image"
        onSelect={(media) => {
          if (mediaTarget) setPath(mediaTarget, media.url);
          setShowMediaPicker(false);
        }}
      />
    </div>
  );
};
