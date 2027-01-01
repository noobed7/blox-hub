import { useEffect, useMemo, useState } from "react";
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
} from "lucide-react";
import { toast } from "sonner";
import { RichTextEditor } from "@/components/blog-builder/RichTextEditor";
import { MediaPicker } from "@/components/media/MediaPicker";
import { useCollection } from "@/hooks/useCollections";
import { useCreateEntry, useEntry, useUpdateEntry } from "@/hooks/useEntries";
import { useCategoriesList } from "@/hooks/useCategories";
import { ApiError } from "@/lib/api";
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
  }, [isEdit, entryQuery.data]);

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

  const save = async (publish?: boolean) => {
    if (!title.trim()) {
      toast.error("Title is required");
      return;
    }
    const finalStatus: EntryStatus = publish ? "published" : status;
    const payload = {
      title: title.trim(),
      excerpt: excerpt.trim() || null,
      status: finalStatus,
      data,
      categoryIds,
    };
    try {
      if (isEdit && entryId) {
        await updateEntry.mutateAsync({ id: entryId, input: payload });
        toast.success("Entry saved");
      } else {
        await createEntry.mutateAsync(payload);
        toast.success("Entry created");
      }
      navigate(`/collections/${collectionId}/entries`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to save entry");
    }
  };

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
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/collections/${collectionId}/entries`)}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => save(false)} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              <Save className="mr-2 h-4 w-4" />
              Save {status === "draft" ? "draft" : ""}
            </Button>
            <Button onClick={() => save(true)} disabled={saving}>
              Publish
            </Button>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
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
              <CardContent>
                <Select value={status} onValueChange={(v) => setStatus(v as EntryStatus)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="published">Published</SelectItem>
                  </SelectContent>
                </Select>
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
                            onClick={() => toggleCategory(c.id)}
                          >
                            <Badge
                              variant={active ? "default" : "outline"}
                              className="cursor-pointer"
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
}

const DynamicField = ({ field, value, onChange, onPickImage }: DynamicFieldProps) => {
  switch (field.type) {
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
              placeholder="Image URL"
              onChange={(e) => onChange(e.target.value)}
              className="flex-1"
            />
            <Button
              variant="outline"
              size="icon"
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
  const items = Array.isArray(value) ? (value as Record<string, unknown>[]) : [];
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
            {simple ? (
              <Input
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
        size="sm"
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
