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
import { Trash2, Plus, ImageIcon, ChevronUp, ChevronDown } from "lucide-react";
import { RichTextEditor } from "./RichTextEditor";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { MediaPicker } from "@/components/media/MediaPicker";
import {
  COMPONENT_SCHEMA,
  STYLE_FIELDS,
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
  /** List/grid components on this page that a pagination control can drive. */
  paginatable: { id: string; label: string }[];
}

interface PropertyPanelProps {
  component: BlogComponent | null;
  onUpdate: (id: string, props: Record<string, unknown>) => void;
  onDelete: (id: string) => void;
  bindingContext?: BindingContext;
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
}: PropertyPanelProps) => {
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [mediaTarget, setMediaTarget] = useState<string>("");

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
        return (
          <div className="space-y-2" key={path}>
            <div className="flex items-center justify-between">
              <Label>{field.label}</Label>
              <span className="text-xs text-muted-foreground">
                {num}
                {field.unit ?? ""}
              </span>
            </div>
            <Slider
              value={[num]}
              min={field.min ?? 0}
              max={field.max ?? 100}
              step={field.step ?? 1}
              onValueChange={(v) => setPath(path, v[0])}
            />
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
            <div className="flex gap-2">
              <Input
                value={(value as string) ?? ""}
                placeholder="Image URL"
                onChange={(e) => setPath(path, e.target.value)}
                className="flex-1"
              />
              <Button variant="outline" size="icon" onClick={() => openMedia(path)}>
                <ImageIcon className="h-4 w-4" />
              </Button>
            </div>
            {value ? (
              <img
                src={value as string}
                alt=""
                className="w-full h-24 object-cover rounded-md border"
              />
            ) : null}
          </div>
        );

      case "list":
        return <ListEditor key={path} field={field} path={path} />;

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
                    className="h-7 w-7"
                    disabled={index === 0}
                    onClick={() => {
                      const next = [...items];
                      [next[index - 1], next[index]] = [next[index], next[index - 1]];
                      update(next);
                    }}
                  >
                    <ChevronUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    disabled={index === items.length - 1}
                    onClick={() => {
                      const next = [...items];
                      [next[index + 1], next[index]] = [next[index], next[index + 1]];
                      update(next);
                    }}
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-destructive"
                    onClick={() => update(items.filter((_, i) => i !== index))}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              {field.itemFields.map((sub) => renderField(sub, `${path}.${index}`))}
            </div>
          ))}
        </div>
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => update([...items, field.newItem()])}
        >
          <Plus className="h-4 w-4 mr-2" />
          {field.addLabel ?? "Add item"}
        </Button>
      </div>
    );
  };

  const binding = getBinding(component.props);

  const setBinding = (next: Binding | undefined) => {
    if (!next || next.mode === "static") {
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
      if (type === "post-meta") {
        return (
          <div className="space-y-2">
            <SectionLabel label="Data source" />
            <p className="text-xs text-muted-foreground">
              Auto-filled from the current entry (date & category) when this page
              renders a single entry.
            </p>
          </div>
        );
      }

      if (targets.length === 0) {
        return (
          <div className="space-y-2">
            <SectionLabel label="Data source" />
            <p className="text-xs text-muted-foreground">
              This component has no dynamic fields.
            </p>
          </div>
        );
      }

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
    const mode = binding?.mode === "query" ? "query" : "static";
    const q = binding?.query ?? {};
    const setQuery = (patch: Partial<NonNullable<Binding["query"]>>) =>
      setBinding({ mode: "query", query: { ...q, ...patch } });

    const isCategoryComponent = type === "category-cards" || type === "category-tags";
    const isPagination = type === "pagination";

    // Pagination is driven by another list/grid on the page (it pages through
    // that component's results using the list's own limit).
    if (isPagination) {
      const targets = bindingContext.paginatable;
      return (
        <div className="space-y-3">
          <SectionLabel label="Data source" />
          <div className="space-y-2">
            <Label>Paginate component</Label>
            {targets.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Add a list or grid component to this page, then choose it here to
                page through its results.
              </p>
            ) : (
              <Select
                value={q.target ?? "__none__"}
                onValueChange={(v) =>
                  setBinding(
                    v === "__none__"
                      ? undefined
                      : { mode: "query", query: { target: v } }
                  )
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a list" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">None</SelectItem>
                  {targets.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <p className="text-xs text-muted-foreground">
              Pages through the selected list using its <strong>Limit</strong> as
              the items shown per page.
            </p>
          </div>
        </div>
      );
    }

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
                  ? {
                      mode: "query",
                      query: {
                        limit: 12,
                        // Default to a concrete collection off-archive so the
                        // component resolves without extra setup.
                        collection: bindingContext.currentCollectionSlug
                          ? undefined
                          : bindingContext.collections[0]?.slug,
                      },
                    }
                  : undefined
              )
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="static">Static (authored here)</SelectItem>
              <SelectItem value="query">Dynamic (from collection)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {mode === "query" && (
          <>
            <div className="space-y-2">
              <Label>Collection</Label>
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
                  <SelectItem value="__current__">Current archive</SelectItem>
                  {bindingContext.collections.map((c) => (
                    <SelectItem key={c.slug} value={c.slug}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {!isCategoryComponent && !isPagination && (
              <>
                <div className="space-y-2">
                  <Label>Category filter</Label>
                  <Select
                    value={
                      q.category === undefined || q.category === null
                        ? "__none__"
                        : q.category === "current"
                          ? "current"
                          : "specific"
                    }
                    onValueChange={(v) =>
                      setQuery({ category: v === "__none__" ? null : v === "current" ? "current" : "" })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">All entries</SelectItem>
                      <SelectItem value="current">Current category (archive)</SelectItem>
                      <SelectItem value="specific">Specific slug…</SelectItem>
                    </SelectContent>
                  </Select>
                  {q.category !== undefined &&
                    q.category !== null &&
                    q.category !== "current" && (
                      <Input
                        value={q.category as string}
                        placeholder="category-slug"
                        onChange={(e) => setQuery({ category: e.target.value })}
                      />
                    )}
                </div>

                <div className="space-y-2">
                  <Label>Image field key</Label>
                  <Input
                    value={q.imageField ?? ""}
                    placeholder="image"
                    onChange={(e) => setQuery({ imageField: e.target.value || undefined })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-2">
                    <Label>Order by</Label>
                    <Select
                      value={q.orderBy ?? "publishedOn"}
                      onValueChange={(v) => setQuery({ orderBy: v as "publishedOn" | "title" })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="publishedOn">Date</SelectItem>
                        <SelectItem value="title">Title</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Direction</Label>
                    <Select
                      value={q.order ?? "desc"}
                      onValueChange={(v) => setQuery({ order: v as "asc" | "desc" })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="desc">Newest first</SelectItem>
                        <SelectItem value="asc">Oldest first</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </>
            )}

            {!isPagination && (
              <div className="space-y-2">
                <Label>Limit</Label>
                <Input
                  type="number"
                  min={1}
                  value={q.limit ?? 12}
                  onChange={(e) => setQuery({ limit: Number(e.target.value) || undefined })}
                />
              </div>
            )}

            <div className="flex items-center justify-between gap-3 py-1">
              <div>
                <Label>Paginate</Label>
                <p className="text-xs text-muted-foreground">
                  Split results into pages (drives Pagination).
                </p>
              </div>
              <Switch
                checked={!!q.paginate}
                onCheckedChange={(checked) => setQuery({ paginate: checked })}
              />
            </div>
          </>
        )}
      </div>
    );
  };

  const contentFields = schema?.fields ?? [];
  const allFields: FieldDef[] = [...contentFields, ...STYLE_FIELDS];

  // Preserve first-seen group order.
  const groups: string[] = [];
  for (const f of allFields) {
    const g = f.group ?? "Content";
    if (!groups.includes(g)) groups.push(g);
  }

  return (
    <div className="h-full flex flex-col">
      <div className="p-4 border-b border-border flex items-center justify-between">
        <h3 className="font-semibold text-foreground">
          {schema?.label ?? component.type}
        </h3>
        <Button size="sm" variant="destructive" onClick={() => onDelete(component.id)}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
      <ScrollArea className="flex-1">
        <div className="p-4 space-y-5">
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
