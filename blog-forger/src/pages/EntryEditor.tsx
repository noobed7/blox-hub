import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArrowLeft,
  Plus,
  Trash2,
  Loader2,
  ImageIcon,
  ChevronUp,
  ChevronDown,
  Save,
  ExternalLink,
  EyeOff,
  Eye,
} from "lucide-react";
import { toast } from "sonner";
import { RichTextEditor } from "@/components/blog-builder/RichTextEditor";
import { MediaPicker } from "@/components/media/MediaPicker";
import { RecipeEditor } from "@/components/recipe/RecipeEditor";
import { legacyToRecipe } from "@/components/recipe/parse";
import { normalizeRecipe } from "@/lib/recipe";
import { useCollection } from "@/hooks/useCollections";
import { useCreateEntry, useEntry, useUpdateEntry } from "@/hooks/useEntries";
import { useCategoriesList } from "@/hooks/useCategories";
import { useSiteUrl } from "@/hooks/useSiteUrl";
import { ApiError, entriesApi } from "@/lib/api";
import type {
  CollectionField,
  EntryStatus,
} from "@/lib/api/types";

const buildListItem = (field: CollectionField): Record<string, unknown> => {
  if (field.listItemFields && field.listItemFields.length) {
    const item: Record<string, unknown> = {};
    for (const sub of field.listItemFields) item[sub.key] = "";
    return item;
  }
  return { text: "" };
};

const snapshotOf = (v: {
  title: string;
  excerpt: string;
  status: EntryStatus;
  data: Record<string, unknown>;
  categoryIds: string[];
}) => JSON.stringify([v.title, v.excerpt, v.status, v.data, [...v.categoryIds].sort()]);

const LEAVE_MESSAGE = "You have unsaved changes. Leave this page and lose them?";

const EntryEditor = () => {
  const { collectionId, entryId } = useParams<{ collectionId: string; entryId: string }>();
  const navigate = useNavigate();
  const isEdit = Boolean(entryId);

  const collectionQuery = useCollection(collectionId);
  const entryQuery = useEntry(entryId);
  const categoriesQuery = useCategoriesList(collectionId);
  const createEntry = useCreateEntry(collectionId ?? "");
  const updateEntry = useUpdateEntry();

  const collection = collectionQuery.data;

  const [title, setTitle] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [status, setStatus] = useState<EntryStatus>("draft");
  const [data, setData] = useState<Record<string, unknown>>({});
  const [categoryIds, setCategoryIds] = useState<string[]>([]);

  // Snapshot of the last saved/loaded state, used to detect unsaved changes.
  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    snapshotOf({ title: "", excerpt: "", status: "draft", data: {}, categoryIds: [] })
  );
  const { siteUrl: publicBase } = useSiteUrl();

  const [mediaOpen, setMediaOpen] = useState(false);
  const [mediaTarget, setMediaTarget] = useState<((url: string) => void) | null>(null);

  useEffect(() => {
    if (!isEdit || !entryQuery.data) return;
    const e = entryQuery.data;
    setTitle(e.title);
    setExcerpt(e.excerpt ?? "");
    setStatus(e.status);
    setData(e.data ?? {});
    setCategoryIds(e.categoryIds ?? []);
    setSavedSnapshot(
      snapshotOf({
        title: e.title,
        excerpt: e.excerpt ?? "",
        status: e.status,
        data: e.data ?? {},
        categoryIds: e.categoryIds ?? [],
      })
    );
  }, [isEdit, entryQuery.data]);

  // Old recipes have no structured recipe yet: pre-fill the editor from the old
  // fields (which stay stored untouched). The saved snapshot includes the
  // converted recipe, so merely opening the entry is not an unsaved change.
  const recipeFieldKey = collection?.fields?.find((f) => f.type === "recipe")?.key;
  const [legacyNotice, setLegacyNotice] = useState(false);
  useEffect(() => {
    if (!isEdit || !entryQuery.data || !recipeFieldKey) return;
    const e = entryQuery.data;
    const stored = e.data ?? {};
    if (normalizeRecipe(stored[recipeFieldKey])) return;
    const converted = legacyToRecipe(stored);
    if (!converted) return;
    const nextData = { ...stored, [recipeFieldKey]: converted };
    setData(nextData);
    setSavedSnapshot(
      snapshotOf({
        title: e.title,
        excerpt: e.excerpt ?? "",
        status: e.status,
        data: nextData,
        categoryIds: e.categoryIds ?? [],
      })
    );
    setLegacyNotice(true);
  }, [isEdit, entryQuery.data, recipeFieldKey]);

  const setField = (key: string, value: unknown) =>
    setData((d) => ({ ...d, [key]: value }));

  const openMedia = (setter: (url: string) => void) => {
    setMediaTarget(() => setter);
    setMediaOpen(true);
  };

  const toggleCategory = (id: string) =>
    setCategoryIds((ids) =>
      ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]
    );

  const isDirty =
    snapshotOf({ title, excerpt, status, data, categoryIds }) !== savedSnapshot;

  // Ask before leaving with unsaved changes: browser close/reload, and clicks on
  // in-app links (the app uses BrowserRouter, so useBlocker is not available).
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey) return;
      const anchor = (e.target as HTMLElement | null)?.closest?.("a[href]");
      if (!anchor || anchor.getAttribute("target") === "_blank") return;
      const href = anchor.getAttribute("href") ?? "";
      if (!href.startsWith("/")) return;
      if (!window.confirm(LEAVE_MESSAGE)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [isDirty]);

  const goBack = useCallback(() => {
    if (isDirty && !window.confirm(LEAVE_MESSAGE)) return;
    navigate(`/collections/${collectionId}/entries`);
  }, [isDirty, navigate, collectionId]);

  /** Saves the entry; resolves to its id, or null when nothing was saved. */
  const save = async (
    nextStatus: EntryStatus,
    message: string
  ): Promise<string | null> => {
    if (!title.trim()) {
      toast.error("Title is required");
      return null;
    }
    // Store the recipe without blank rows; the old fields are left as they are.
    const savedData = { ...data };
    if (recipeFieldKey && recipeFieldKey in savedData) {
      const cleaned = normalizeRecipe(savedData[recipeFieldKey]);
      if (cleaned) savedData[recipeFieldKey] = cleaned;
      else delete savedData[recipeFieldKey];
    }
    const payload = {
      title: title.trim(),
      excerpt: excerpt.trim() || null,
      status: nextStatus,
      data: savedData,
      categoryIds,
    };
    try {
      if (isEdit && entryId) {
        await updateEntry.mutateAsync({ id: entryId, input: payload });
        setStatus(nextStatus);
        setData(savedData);
        setLegacyNotice(false);
        setSavedSnapshot(
          snapshotOf({ title: payload.title, excerpt: payload.excerpt ?? "", status: nextStatus, data: savedData, categoryIds })
        );
        // Reflect the trimmed values that were actually saved.
        setTitle(payload.title);
        setExcerpt(payload.excerpt ?? "");
        toast.success(message);
        return entryId;
      } else {
        const created = await createEntry.mutateAsync(payload);
        toast.success(message);
        // Stay in the editor: move to the edit URL of the new entry.
        setData(savedData);
        setSavedSnapshot(
          snapshotOf({ title, excerpt, status: nextStatus, data: savedData, categoryIds })
        );
        navigate(`/collections/${collectionId}/entries/${created.id}`, { replace: true });
        return created.id;
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to save entry");
      return null;
    }
  };

  const [previewing, setPreviewing] = useState(false);

  // Saves as-is (never publishing) and opens the entry rendered on the public
  // site via a short-lived signed token, so no admin cookie is needed there.
  const preview = async () => {
    if (!title.trim()) {
      toast.error("Title is required");
      return;
    }
    const live = isEdit && status === "published";
    if (live && isDirty) {
      const ok = window.confirm(
        "This entry is live, so your unsaved edits can't be saved without publishing them. " +
          "The preview will show the last saved version. Continue?"
      );
      if (!ok) return;
    }
    // Open synchronously (inside the click) so popup blockers allow it.
    const win = window.open("about:blank", "_blank");
    if (win) win.opener = null;
    setPreviewing(true);
    try {
      let id = entryId ?? null;
      if (!live && (isDirty || !isEdit)) {
        id = await save("draft", "Draft saved");
        if (!id) {
          win?.close();
          return;
        }
      }
      if (!id) {
        win?.close();
        return;
      }
      const { token } = await entriesApi.createPreviewToken(id);
      const url = `${publicBase}/entry-preview/${encodeURIComponent(token)}`;
      if (win) win.location.href = url;
      else toast.message("Popup blocked", { description: url });
    } catch (err) {
      win?.close();
      toast.error(err instanceof ApiError ? err.message : "Failed to open preview");
    } finally {
      setPreviewing(false);
    }
  };

  const viewUrl =
    isEdit && status === "published" && collection && entryQuery.data
      ? `${publicBase}/${collection.basePath}/${entryQuery.data.slug}`
      : null;

  const saving = createEntry.isPending || updateEntry.isPending;
  const loading =
    collectionQuery.isLoading || (isEdit && entryQuery.isLoading);

  const categories = categoriesQuery.data ?? [];

  const fields = useMemo(() => collection?.fields ?? [], [collection]);

  if (loading) {
    return (
      <AdminLayout title="Entry">
        <div className="flex items-center justify-center py-20 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading…
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      title={isEdit ? "Edit entry" : "New entry"}
      subtitle={collection ? collection.name : undefined}
    >
      <div className="space-y-6 pb-24 md:pb-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button variant="ghost" size="sm" onClick={goBack}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            {isDirty && (
              <span className="text-sm text-muted-foreground">Unsaved changes</span>
            )}
            <Button variant="outline" size="sm" onClick={preview} disabled={saving || previewing}>
              {previewing ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Eye className="mr-2 h-4 w-4" />
              )}
              Preview
            </Button>
            {viewUrl && (
              <Button variant="outline" size="sm" asChild>
                <a href={viewUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="mr-2 h-4 w-4" />
                  <span className="sm:hidden">View</span>
                  <span className="hidden sm:inline">View on site</span>
                </a>
              </Button>
            )}
          </div>
          {/* Primary actions: pinned to the bottom of the screen on phones so
              Save / Publish are always one thumb-tap away. */}
          <div className="fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t bg-background/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:static md:z-auto md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none [&>button]:flex-1 md:[&>button]:flex-none">
            {status === "published" ? (
              <>
                <Button
                  variant="outline"
                  onClick={() => save("draft", "Entry unpublished")}
                  disabled={saving}
                >
                  <EyeOff className="mr-2 h-4 w-4" />
                  Unpublish
                </Button>
                <Button onClick={() => save("published", "Entry updated")} disabled={saving}>
                  {saving ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-2 h-4 w-4" />
                  )}
                  Update
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="outline"
                  onClick={() => save("draft", "Draft saved")}
                  disabled={saving}
                >
                  {saving ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-2 h-4 w-4" />
                  )}
                  Save draft
                </Button>
                <Button onClick={() => save("published", "Entry published")} disabled={saving}>
                  Publish
                </Button>
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="min-w-0 space-y-6 lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Basics</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Title *</Label>
                  <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Entry title"
                    enterKeyHint="next"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Excerpt</Label>
                  <Textarea
                    value={excerpt}
                    onChange={(e) => setExcerpt(e.target.value)}
                    placeholder="Short summary shown in listings"
                    rows={2}
                  />
                </div>
              </CardContent>
            </Card>

            {fields.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Content</CardTitle>
                </CardHeader>
                <CardContent className="space-y-5">
                  {fields.map((field) => (
                    <DynamicField
                      key={field.key}
                      field={field}
                      value={data[field.key]}
                      onChange={(v) => setField(field.key, v)}
                      onPickImage={openMedia}
                      legacyNotice={legacyNotice}
                    />
                  ))}
                </CardContent>
              </Card>
            )}
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Status</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Badge variant={status === "published" ? "default" : "secondary"}>
                  {status === "published" ? "Published" : "Draft"}
                </Badge>
                <p className="text-sm text-muted-foreground">
                  {status === "published"
                    ? "Visible on your site. Use Update to save changes, or Unpublish to hide it."
                    : "Not visible on your site yet. Use Publish when it is ready."}
                </p>
              </CardContent>
            </Card>

            {collection?.hasCategories && (
              <Card>
                <CardHeader>
                  <CardTitle>Categories</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {categories.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No categories yet. Create some under Categories.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {categories.map((c) => {
                        const active = categoryIds.includes(c.id);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            aria-pressed={active}
                            className="-m-1 p-1 min-h-[44px] flex items-center"
                            onClick={() => toggleCategory(c.id)}
                          >
                            <Badge
                              variant={active ? "default" : "outline"}
                              className="cursor-pointer px-3 py-1.5 text-sm"
                            >
                              {c.name}
                            </Badge>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>

      <MediaPicker
        open={mediaOpen}
        onClose={() => setMediaOpen(false)}
        type="image"
        onSelect={(media) => {
          mediaTarget?.(media.url);
          setMediaOpen(false);
        }}
      />
    </AdminLayout>
  );
};

interface DynamicFieldProps {
  field: CollectionField;
  value: unknown;
  onChange: (value: unknown) => void;
  onPickImage: (setter: (url: string) => void) => void;
  legacyNotice?: boolean;
}

const DynamicField = ({ field, value, onChange, onPickImage, legacyNotice }: DynamicFieldProps) => {
  switch (field.type) {
    case "recipe":
      return (
        <RecipeEditor
          value={value}
          onChange={(r) => onChange(r)}
          onPickImage={onPickImage}
          legacyNotice={legacyNotice}
        />
      );

    case "text":
      return (
        <div className="space-y-2">
          <Label>{field.label}</Label>
          <Input
            value={(value as string) ?? ""}
            onChange={(e) => onChange(e.target.value)}
          />
          {field.help && <p className="text-xs text-muted-foreground">{field.help}</p>}
        </div>
      );

    case "textarea":
      return (
        <div className="space-y-2">
          <Label>{field.label}</Label>
          <Textarea
            value={(value as string) ?? ""}
            rows={3}
            onChange={(e) => onChange(e.target.value)}
          />
        </div>
      );

    case "richtext":
      return (
        <div className="space-y-2">
          <Label>{field.label}</Label>
          <RichTextEditor
            content={(value as string) ?? ""}
            onChange={(html) => onChange(html)}
          />
        </div>
      );

    case "number":
      return (
        <div className="space-y-2">
          <Label>{field.label}</Label>
          <Input
            type="number"
            inputMode="decimal"
            value={value === undefined || value === null ? "" : String(value)}
            onChange={(e) =>
              onChange(e.target.value === "" ? null : Number(e.target.value))
            }
          />
        </div>
      );

    case "date":
      return (
        <div className="space-y-2">
          <Label>{field.label}</Label>
          <Input
            type="date"
            value={(value as string) ?? ""}
            onChange={(e) => onChange(e.target.value)}
          />
        </div>
      );

    case "boolean":
      return (
        <div className="flex items-center justify-between rounded-lg border p-3">
          <Label>{field.label}</Label>
          <Switch checked={Boolean(value)} onCheckedChange={(v) => onChange(v)} />
        </div>
      );

    case "select":
      return (
        <div className="space-y-2">
          <Label>{field.label}</Label>
          <Select
            value={(value as string) ?? ""}
            onValueChange={(v) => onChange(v)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select…" />
            </SelectTrigger>
            <SelectContent>
              {(field.options ?? []).map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      );

    case "image": {
      const src = (value as string) ?? "";
      return (
        <div className="space-y-2">
          <Label>{field.label}</Label>
          <div className="flex gap-2">
            <Input
              value={src}
              type="url"
              inputMode="url"
              placeholder="Image URL"
              onChange={(e) => onChange(e.target.value)}
              className="flex-1"
            />
            <Button
              variant="outline"
              size="icon"
              className="shrink-0"
              aria-label="Choose or upload a photo"
              onClick={() => onPickImage((url) => onChange(url))}
            >
              <ImageIcon className="h-4 w-4" />
            </Button>
          </div>
          {src && (
            <img
              src={src}
              alt=""
              className="h-24 w-full rounded-md border object-cover"
            />
          )}
        </div>
      );
    }

    case "list":
      return (
        <ListField field={field} value={value} onChange={onChange} onPickImage={onPickImage} />
      );

    default:
      return null;
  }
};

const ListField = ({ field, value, onChange, onPickImage }: DynamicFieldProps) => {
  // Imported recipes store simple lists as plain strings.
  const items: Record<string, unknown>[] = Array.isArray(value)
    ? value.map((item) =>
        typeof item === "string" ? { text: item } : (item as Record<string, unknown>)
      )
    : [];
  const subFields = field.listItemFields ?? [];
  const simple = subFields.length === 0;

  const update = (next: Record<string, unknown>[]) => onChange(next);

  return (
    <div className="space-y-2">
      <Label>{field.label}</Label>
      <div className="space-y-3">
        {items.map((item, index) => (
          <div key={index} className="rounded-lg border p-3 space-y-2">
            <div className="flex items-center justify-end gap-1">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Move up"
                className="h-11 w-11 md:h-7 md:w-7"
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
                aria-label="Move down"
                className="h-11 w-11 md:h-7 md:w-7"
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
                aria-label="Remove item"
                className="h-11 w-11 md:h-7 md:w-7 text-destructive"
                onClick={() => update(items.filter((_, i) => i !== index))}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
            {simple ? (
              <Textarea
                rows={2}
                value={(item.text as string) ?? ""}
                onChange={(e) => {
                  const next = [...items];
                  next[index] = { text: e.target.value };
                  update(next);
                }}
              />
            ) : (
              subFields.map((sub) => (
                <DynamicField
                  key={sub.key}
                  field={sub}
                  value={item[sub.key]}
                  onChange={(v) => {
                    const next = [...items];
                    next[index] = { ...next[index], [sub.key]: v };
                    update(next);
                  }}
                  onPickImage={onPickImage}
                />
              ))
            )}
          </div>
        ))}
      </div>
      <Button
        variant="outline"
        className="w-full"
        onClick={() => update([...items, buildListItem(field)])}
      >
        <Plus className="mr-2 h-4 w-4" />
        Add item
      </Button>
    </div>
  );
};

export default EntryEditor;
