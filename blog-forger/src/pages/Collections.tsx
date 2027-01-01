import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Plus,
  Database,
  Trash2,
  Loader2,
  ChevronUp,
  ChevronDown,
  Pencil,
  ListTree,
  ExternalLink,
  LayoutTemplate,
  ChevronDown as ChevronDownIcon,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import {
  useCollectionsList,
  useCreateCollection,
  useDeleteCollection,
  useUpdateCollection,
} from "@/hooks/useCollections";
import { usePagesList } from "@/hooks/usePages";
import { useRecipeBlogSetup, useStandardRecipePages } from "@/hooks/useRecipeBlogSetup";
import { useDomainsList } from "@/hooks/useDomains";
import { ApiError } from "@/lib/api";
import { API_BASE_URL } from "@/lib/api/client";
import type {
  CollectionField,
  CollectionFieldType,
  CollectionRecord,
} from "@/lib/api/types";

const NONE = "__none__";

const FIELD_TYPES: { label: string; value: CollectionFieldType }[] = [
  { label: "Text", value: "text" },
  { label: "Text area", value: "textarea" },
  { label: "Rich text", value: "richtext" },
  { label: "Number", value: "number" },
  { label: "Image", value: "image" },
  { label: "Toggle", value: "boolean" },
  { label: "Select", value: "select" },
  { label: "Date", value: "date" },
  { label: "List", value: "list" },
  { label: "Recipe", value: "recipe" },
];

const toKey = (label: string) =>
  label
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

interface FormState {
  name: string;
  namePlural: string;
  basePath: string;
  categoryBasePath: string;
  hasCategories: boolean;
  fields: CollectionField[];
  singleTemplatePageId: string | null;
  archiveTemplatePageId: string | null;
}

const emptyForm = (): FormState => ({
  name: "",
  namePlural: "",
  basePath: "",
  categoryBasePath: "category",
  hasCategories: true,
  fields: [],
  singleTemplatePageId: null,
  archiveTemplatePageId: null,
});

const Collections = () => {
  const navigate = useNavigate();
  const { data: collections, isLoading, error } = useCollectionsList();
  const pagesQuery = usePagesList({ page: 1, limit: 100 });
  const domainsQuery = useDomainsList();
  const createCollection = useCreateCollection();
  const updateCollection = useUpdateCollection();
  const deleteCollection = useDeleteCollection();
  const recipeSetup = useRecipeBlogSetup();
  const standardPages = useStandardRecipePages();
  const [confirmStandard, setConfirmStandard] = useState(false);

  const [showDialog, setShowDialog] = useState(false);
  const [editing, setEditing] = useState<CollectionRecord | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [pendingDelete, setPendingDelete] = useState<CollectionRecord | null>(null);

  const pages = useMemo(() => pagesQuery.data?.pages ?? [], [pagesQuery.data]);

  // Public pages are served from the backend origin; prefer a verified custom
  // domain when the tenant has one (mirrors the logic in Pages.tsx).
  const publicBase = useMemo(() => {
    const domains = domainsQuery.data ?? [];
    const pick =
      domains.find((d) => d.isPrimary && d.status === "verified") ??
      domains.find((d) => d.status === "verified") ??
      domains.find((d) => d.isPrimary) ??
      domains[0];
    if (pick) {
      const scheme = pick.domain.startsWith("localhost") ? "http" : "https";
      return `${scheme}://${pick.domain}`;
    }
    return API_BASE_URL;
  }, [domainsQuery.data]);

  const openLiveArchive = (c: CollectionRecord) =>
    window.open(
      `${publicBase}/${c.basePath}`,
      "_blank",
      "noopener,noreferrer"
    );

  const editTemplate = (pageId: string | null) => {
    if (!pageId) return;
    navigate(`/blog-builder?id=${pageId}`);
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setShowDialog(true);
  };

  const openEdit = (c: CollectionRecord) => {
    setEditing(c);
    setForm({
      name: c.name,
      namePlural: c.namePlural,
      basePath: c.basePath,
      categoryBasePath: c.categoryBasePath,
      hasCategories: c.hasCategories,
      fields: c.fields ?? [],
      singleTemplatePageId: c.singleTemplatePageId,
      archiveTemplatePageId: c.archiveTemplatePageId,
    });
    setShowDialog(true);
  };

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const handleNameChange = (name: string) => {
    setForm((f) => ({
      ...f,
      name,
      // Only auto-fill derived fields while creating.
      namePlural: editing ? f.namePlural : f.namePlural || name,
      basePath: editing ? f.basePath : toKey(name).replace(/_/g, "-"),
    }));
  };

  const addField = () => {
    set("fields", [
      ...form.fields,
      { key: `field_${form.fields.length + 1}`, label: "New field", type: "text" },
    ]);
  };

  const updateField = (index: number, patch: Partial<CollectionField>) => {
    set(
      "fields",
      form.fields.map((f, i) => (i === index ? { ...f, ...patch } : f))
    );
  };

  const removeField = (index: number) =>
    set("fields", form.fields.filter((_, i) => i !== index));

  const moveField = (index: number, dir: -1 | 1) => {
    const next = [...form.fields];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    set("fields", next);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      toast.error("Name is required");
      return;
    }
    if (!form.namePlural.trim()) {
      toast.error("Plural name is required");
      return;
    }
    // Ensure field keys are present + unique.
    const keys = new Set<string>();
    for (const f of form.fields) {
      const key = f.key.trim();
      if (!key) {
        toast.error(`Field "${f.label}" needs a key`);
        return;
      }
      if (keys.has(key)) {
        toast.error(`Duplicate field key "${key}"`);
        return;
      }
      keys.add(key);
    }

    const payload = {
      name: form.name.trim(),
      namePlural: form.namePlural.trim(),
      basePath: form.basePath.trim() || toKey(form.name).replace(/_/g, "-"),
      categoryBasePath: form.categoryBasePath.trim() || "category",
      hasCategories: form.hasCategories,
      fields: form.fields,
      singleTemplatePageId: form.singleTemplatePageId,
      archiveTemplatePageId: form.archiveTemplatePageId,
    };

    try {
      if (editing) {
        await updateCollection.mutateAsync({ id: editing.id, input: payload });
        toast.success("Collection updated");
      } else {
        await createCollection.mutateAsync(payload);
        toast.success("Collection created");
      }
      setShowDialog(false);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to save collection");
    }
  };

  const handleDeleteConfirmed = async () => {
    if (!pendingDelete) return;
    try {
      await deleteCollection.mutateAsync(pendingDelete.id);
      toast.success("Collection deleted");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to delete collection");
    } finally {
      setPendingDelete(null);
    }
  };

  const saving = createCollection.isPending || updateCollection.isPending;

  // A published page is stored as a draft and a published record with the same
  // slug: offer it once, keeping whichever record is already assigned.
  const pageOptions = useMemo(() => {
    const assigned = new Set(
      (collections ?? []).flatMap((c) => [c.singleTemplatePageId, c.archiveTemplatePageId])
    );
    const rank = (p: (typeof pages)[number]) =>
      (assigned.has(p.id) ? 2 : 0) + (p.status === "draft" ? 1 : 0);
    const bySlug = new Map<string, (typeof pages)[number]>();
    for (const p of pages) {
      const seen = bySlug.get(p.slug);
      if (!seen || rank(p) > rank(seen)) bySlug.set(p.slug, p);
    }
    return [
      { id: NONE, title: "None" },
      ...[...bySlug.values()].map((p) => ({ id: p.id, title: `${p.title} (/${p.slug})` })),
    ];
  }, [pages, collections]);

  return (
    <AdminLayout
      title="Collections"
      subtitle="Define custom content types (recipes, events, …) with reusable templates"
    >
      <div className="space-y-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 p-4 sm:p-6">
            <CardTitle>Content Types</CardTitle>
            <Button onClick={openCreate}>
              <Plus className="mr-2 h-4 w-4" />
              New Collection
            </Button>
          </CardHeader>
          <CardContent className="space-y-3 p-4 pt-0 sm:p-6 sm:pt-0">
            {isLoading ? (
              <div className="flex items-center justify-center py-10 text-muted-foreground">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading…
              </div>
            ) : error ? (
              <p className="py-6 text-center text-sm text-destructive">
                {error instanceof Error ? error.message : "Failed to load collections"}
              </p>
            ) : (collections ?? []).length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                <Database className="h-10 w-10 text-muted-foreground" />
                <div>
                  <p className="font-medium">No collections yet</p>
                  <p className="text-sm text-muted-foreground">
                    Create a content type like &quot;Recipes&quot; to author entries and
                    render them with a shared template.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  <Button
                    disabled={recipeSetup.isPending}
                    onClick={() =>
                      recipeSetup.mutate(undefined, {
                        onSuccess: () =>
                          toast.success(
                            "Recipe blog is ready: recipes, home, About and Contacts pages were created."
                          ),
                        onError: (e) =>
                          toast.error(e instanceof ApiError ? e.message : "Setup failed"),
                      })
                    }
                  >
                    {recipeSetup.isPending ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <LayoutTemplate className="mr-2 h-4 w-4" />
                    )}
                    Set up recipe blog
                  </Button>
                  <Button variant="outline" onClick={openCreate}>
                    <Plus className="mr-2 h-4 w-4" />
                    New Collection
                  </Button>
                </div>
              </div>
            ) : (
              (collections ?? []).map((c) => (
                <div
                  key={c.id}
                  className="flex flex-col gap-3 rounded-lg border p-3 sm:p-4 transition-colors hover:bg-accent/50 md:flex-row md:items-center md:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary">
                      <Database className="h-5 w-5 text-secondary-foreground" />
                    </div>
                    <div>
                      <p className="font-medium">{c.namePlural}</p>
                      <p className="text-sm text-muted-foreground">
                        <span className="font-mono">/{c.basePath}</span> •{" "}
                        {c.fields.length} fields
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        <Badge
                          variant={c.archiveTemplatePageId ? "outline" : "secondary"}
                          className="text-[10px] font-normal"
                        >
                          Archive template:{" "}
                          {c.archiveTemplatePageId ? "set" : "not set"}
                        </Badge>
                        <Badge
                          variant={c.singleTemplatePageId ? "outline" : "secondary"}
                          className="text-[10px] font-normal"
                        >
                          Single template:{" "}
                          {c.singleTemplatePageId ? "set" : "not set"}
                        </Badge>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    <Badge variant="secondary">{c.entryCount ?? 0} entries</Badge>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm">
                          <LayoutTemplate className="mr-2 h-4 w-4" />
                          Templates
                          <ChevronDownIcon className="ml-1 h-3.5 w-3.5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-56">
                        <DropdownMenuLabel>Live pages</DropdownMenuLabel>
                        <DropdownMenuItem onSelect={() => openLiveArchive(c)}>
                          <ExternalLink className="mr-2 h-4 w-4" />
                          Open live archive
                          <span className="ml-auto font-mono text-[10px] text-muted-foreground">
                            /{c.basePath}
                          </span>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuLabel>Edit templates</DropdownMenuLabel>
                        <DropdownMenuItem
                          disabled={!c.archiveTemplatePageId}
                          onSelect={() => editTemplate(c.archiveTemplatePageId)}
                        >
                          <Pencil className="mr-2 h-4 w-4" />
                          Archive template
                          {!c.archiveTemplatePageId && (
                            <span className="ml-auto text-[10px] text-muted-foreground">
                              not set
                            </span>
                          )}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={!c.singleTemplatePageId}
                          onSelect={() => editTemplate(c.singleTemplatePageId)}
                        >
                          <Pencil className="mr-2 h-4 w-4" />
                          Single template
                          {!c.singleTemplatePageId && (
                            <span className="ml-auto text-[10px] text-muted-foreground">
                              not set
                            </span>
                          )}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigate(`/collections/${c.id}/entries`)}
                    >
                      <ListTree className="mr-2 h-4 w-4" />
                      Entries
                    </Button>
                    {c.slug === "recipe" && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="min-h-11 sm:min-h-0"
                        onClick={() => setConfirmStandard(true)}
                      >
                        <Wand2 className="mr-2 h-4 w-4" />
                        Update recipe pages
                      </Button>
                    )}
                    <Button variant="outline" size="sm" onClick={() => openEdit(c)}>
                      <Pencil className="mr-2 h-4 w-4" />
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive"
                      aria-label={`Delete ${c.name}`}
                      onClick={() => setPendingDelete(c)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-2xl max-h-[92dvh] sm:max-h-[85vh] flex flex-col overflow-hidden">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Collection" : "New Collection"}</DialogTitle>
          </DialogHeader>

          <div className="flex-1 min-h-0 overflow-y-auto -mx-4 px-4 sm:-mx-6 sm:px-6">
            <div className="space-y-5 py-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Singular name *</Label>
                  <Input
                    value={form.name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="Recipe"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Plural name *</Label>
                  <Input
                    value={form.namePlural}
                    onChange={(e) => set("namePlural", e.target.value)}
                    placeholder="Recipes"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Base path</Label>
                  <Input
                    value={form.basePath}
                    onChange={(e) => set("basePath", e.target.value)}
                    placeholder="recipes"
                  />
                  <p className="text-xs text-muted-foreground">
                    Public URLs: /{form.basePath || "recipes"}/entry-slug
                  </p>
                </div>
                <div className="space-y-2">
                  <Label>Category path segment</Label>
                  <Input
                    value={form.categoryBasePath}
                    onChange={(e) => set("categoryBasePath", e.target.value)}
                    placeholder="category"
                    disabled={!form.hasCategories}
                  />
                  <p className="text-xs text-muted-foreground">
                    /{form.basePath || "recipes"}/{form.categoryBasePath || "category"}/slug
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <Label>Enable categories</Label>
                  <p className="text-xs text-muted-foreground">
                    Allow entries to be grouped into category archives.
                  </p>
                </div>
                <Switch
                  checked={form.hasCategories}
                  onCheckedChange={(v) => set("hasCategories", v)}
                />
              </div>

              <Separator />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Single template page</Label>
                  <Select
                    value={form.singleTemplatePageId ?? NONE}
                    onValueChange={(v) =>
                      set("singleTemplatePageId", v === NONE ? null : v)
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select a page" />
                    </SelectTrigger>
                    <SelectContent>
                      {pageOptions.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Renders a single entry (e.g. one recipe).
                  </p>
                </div>
                <div className="space-y-2">
                  <Label>Archive template page</Label>
                  <Select
                    value={form.archiveTemplatePageId ?? NONE}
                    onValueChange={(v) =>
                      set("archiveTemplatePageId", v === NONE ? null : v)
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select a page" />
                    </SelectTrigger>
                    <SelectContent>
                      {pageOptions.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Lists entries and category archives.
                  </p>
                </div>
              </div>

              <Separator />

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Fields</Label>
                    <p className="text-xs text-muted-foreground">
                      The data each entry stores (bindable in the builder).
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={addField}>
                    <Plus className="mr-2 h-4 w-4" />
                    Add field
                  </Button>
                </div>

                {form.fields.length === 0 && (
                  <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
                    No fields yet. Add fields like &quot;Image&quot;, &quot;Prep time&quot;,
                    or &quot;Ingredients&quot;.
                  </p>
                )}

                {form.fields.map((field, index) => (
                  <FieldRow
                    key={index}
                    field={field}
                    index={index}
                    isFirst={index === 0}
                    isLast={index === form.fields.length - 1}
                    onChange={(patch) => updateField(index, patch)}
                    onRemove={() => removeField(index)}
                    onMove={(dir) => moveField(index, dir)}
                  />
                ))}
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setShowDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editing ? "Save changes" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmStandard} onOpenChange={setConfirmStandard}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update recipe pages?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This gives your recipes one combined Recipe field (ingredients, steps, times,
            notes) and updates your single recipe page to show it in the same place. Recipes
            you already wrote are kept exactly as they are and still display. It also makes
            sure a recipe list page and a single recipe page are in use, styled like your home
            page. Your other pages are not deleted, and pressing it again is safe.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmStandard(false)}>
              Cancel
            </Button>
            <Button
              disabled={standardPages.isPending}
              onClick={() =>
                standardPages.mutate(undefined, {
                  onSuccess: () => {
                    toast.success("Recipe pages are up to date");
                    setConfirmStandard(false);
                  },
                  onError: (e) => toast.error(e.message || "Could not set up the pages"),
                })
              }
            >
              {standardPages.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Update now
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!pendingDelete} onOpenChange={(o) => !o && setPendingDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete collection?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This permanently deletes &quot;{pendingDelete?.namePlural}&quot;. Entries must
            be removed first.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteConfirmed}
              disabled={deleteCollection.isPending}
            >
              {deleteCollection.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
};

interface FieldRowProps {
  field: CollectionField;
  index: number;
  isFirst: boolean;
  isLast: boolean;
  onChange: (patch: Partial<CollectionField>) => void;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
}

const FieldRow = ({
  field,
  isFirst,
  isLast,
  onChange,
  onRemove,
  onMove,
}: FieldRowProps) => {
  const optionsText = (field.options ?? []).map((o) => o.label).join(", ");

  return (
    <div className="rounded-lg border p-3 space-y-3">
      <div className="flex items-start gap-2">
        <div className="grid flex-1 grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label className="text-xs">Label</Label>
            <Input
              value={field.label}
              onChange={(e) => {
                const label = e.target.value;
                // Keep key in sync only if it still matches the derived key.
                const derived = toKey(field.label);
                onChange(
                  field.key === derived || !field.key
                    ? { label, key: toKey(label) }
                    : { label }
                );
              }}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Key</Label>
            <Input
              value={field.key}
              onChange={(e) => onChange({ key: toKey(e.target.value) })}
            />
          </div>
        </div>
        <div className="flex flex-col gap-1 pt-5">
          <Button
            variant="ghost"
            size="icon"
            className="h-11 w-11 md:h-7 md:w-7"
            disabled={isFirst}
            onClick={() => onMove(-1)}
          >
            <ChevronUp className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-11 w-11 md:h-7 md:w-7"
            disabled={isLast}
            onClick={() => onMove(1)}
          >
            <ChevronDown className="h-3.5 w-3.5" />
          </Button>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-11 w-11 md:h-7 md:w-7 text-destructive"
          onClick={onRemove}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label className="text-xs">Type</Label>
          <Select
            value={field.type}
            onValueChange={(v) => onChange({ type: v as CollectionFieldType })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FIELD_TYPES.map((t) => (
                <SelectItem key={t.value} value={t.value}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center justify-between pt-6">
          <Label className="text-xs">Required</Label>
          <Switch
            checked={!!field.required}
            onCheckedChange={(v) => onChange({ required: v })}
          />
        </div>
      </div>

      {field.type === "select" && (
        <div className="space-y-1">
          <Label className="text-xs">Options (comma separated)</Label>
          <Input
            value={optionsText}
            placeholder="Easy, Medium, Hard"
            onChange={(e) =>
              onChange({
                options: e.target.value
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean)
                  .map((label) => ({ label, value: label })),
              })
            }
          />
        </div>
      )}

      {field.type === "list" && (
        <div className="space-y-1">
          <Label className="text-xs">List item fields (comma separated labels)</Label>
          <Input
            value={(field.listItemFields ?? []).map((f) => f.label).join(", ")}
            placeholder="Text"
            onChange={(e) =>
              onChange({
                listItemFields: e.target.value
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean)
                  .map((label) => ({ label, key: toKey(label), type: "text" as const })),
              })
            }
          />
          <p className="text-[11px] text-muted-foreground">
            Leave empty to store simple text items (e.g. ingredients).
          </p>
        </div>
      )}
    </div>
  );
};

export default Collections;
