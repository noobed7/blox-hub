import { useMemo, useState } from "react";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import { Plus, Search, Edit, Trash2, Loader2, ImageIcon } from "lucide-react";
import { toast } from "sonner";
import { MediaPicker } from "@/components/media/MediaPicker";
import { useCollectionsList } from "@/hooks/useCollections";
import {
  useCategoriesList,
  useCreateCategory,
  useDeleteCategory,
  useUpdateCategory,
} from "@/hooks/useCategories";
import { ApiError } from "@/lib/api";
import { nestCategories } from "@/lib/categories";
import type { CategoryRecord } from "@/lib/api/types";

const GLOBAL = "__global__";
const ALL = "__all__";
const NO_PARENT = "__none__";

const Categories = () => {
  const collectionsQuery = useCollectionsList();
  const collections = collectionsQuery.data ?? [];

  const [collectionFilter, setCollectionFilter] = useState<string>(ALL);
  const filterId =
    collectionFilter === ALL || collectionFilter === GLOBAL ? undefined : collectionFilter;

  const { data: categories, isLoading, error } = useCategoriesList(filterId);
  // Parents and subcategory counts come from every category, whatever the filter shows.
  const allCategories = useCategoriesList().data ?? [];
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();
  const deleteCategory = useDeleteCategory();

  const [searchQuery, setSearchQuery] = useState("");
  const [showDialog, setShowDialog] = useState(false);
  const [editing, setEditing] = useState<CategoryRecord | null>(null);
  const [form, setForm] = useState({
    name: "",
    description: "",
    image: "",
    collectionId: GLOBAL,
    parentId: NO_PARENT,
  });
  const [mediaOpen, setMediaOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<CategoryRecord | null>(null);

  const filtered = useMemo(() => {
    const list = (categories ?? []).filter(
      (c) => collectionFilter !== GLOBAL || !c.collectionId
    );
    if (!searchQuery) return nestCategories(list);
    const q = searchQuery.toLowerCase();
    return nestCategories(
      list.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.slug.toLowerCase().includes(q) ||
          (c.description ?? "").toLowerCase().includes(q)
      )
    );
  }, [categories, searchQuery, collectionFilter]);

  const parentName = (id: string | null | undefined) =>
    id ? allCategories.find((c) => c.id === id)?.name : undefined;
  const subcategoryCount = (id: string | undefined) =>
    id ? allCategories.filter((c) => c.parentId === id).length : 0;

  // A parent is a top-level category usable wherever this one is.
  const parentOptions = (collectionId: string) =>
    allCategories.filter(
      (c) =>
        !c.parentId &&
        c.id !== editing?.id &&
        (!c.collectionId || c.collectionId === collectionId)
    );
  const hasSubcategories = subcategoryCount(editing?.id) > 0;

  const collectionName = (id: string | null) =>
    id ? collections.find((c) => c.id === id)?.namePlural ?? "—" : "All collections";

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: "",
      description: "",
      image: "",
      // With one collection, that is what a new category is for.
      collectionId:
        filterId ??
        (collectionFilter === ALL && collections.length === 1 ? collections[0].id : GLOBAL),
      parentId: NO_PARENT,
    });
    setShowDialog(true);
  };

  const openEdit = (category: CategoryRecord) => {
    setEditing(category);
    setForm({
      name: category.name,
      description: category.description ?? "",
      image: category.image ?? "",
      collectionId: category.collectionId ?? GLOBAL,
      parentId: category.parentId ?? NO_PARENT,
    });
    setShowDialog(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      toast.error("Category name is required");
      return;
    }
    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      image: form.image.trim() || null,
      collectionId: form.collectionId === GLOBAL ? null : form.collectionId,
      parentId: form.parentId === NO_PARENT ? null : form.parentId,
    };
    try {
      if (editing) {
        await updateCategory.mutateAsync({ id: editing.id, input: payload });
        toast.success("Category updated");
      } else {
        await createCategory.mutateAsync(payload);
        toast.success("Category created");
      }
      setShowDialog(false);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to save category");
    }
  };

  const handleDeleteConfirmed = async () => {
    if (!pendingDelete) return;
    try {
      await deleteCategory.mutateAsync(pendingDelete.id);
      toast.success("Category deleted");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Failed to delete category");
    } finally {
      setPendingDelete(null);
    }
  };

  const saving = createCategory.isPending || updateCategory.isPending;

  return (
    <AdminLayout title="Categories" subtitle="Manage your content categories">
      <div className="space-y-6">
        <Card>
          <CardHeader className="space-y-3 p-4 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <CardTitle>All Categories</CardTitle>
              <Button onClick={openCreate}>
                <Plus className="mr-2 h-4 w-4" />
                New Category
              </Button>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Select value={collectionFilter} onValueChange={setCollectionFilter}>
                <SelectTrigger className="sm:w-48" aria-label="Filter by collection">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>Every category</SelectItem>
                  <SelectItem value={GLOBAL}>Shared by all collections</SelectItem>
                  {collections.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.namePlural}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="relative sm:w-56">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  enterKeyHint="search"
                  placeholder="Search categories..."
                  className="pl-9"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
            {isLoading ? (
              <div className="flex items-center justify-center py-10 text-muted-foreground">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading…
              </div>
            ) : error ? (
              <p className="py-6 text-center text-sm text-destructive">
                {error instanceof Error ? error.message : "Failed to load categories"}
              </p>
            ) : (
              <>
              <div className="space-y-3 md:hidden">
                {filtered.length === 0 ? (
                  <p className="py-8 text-center text-muted-foreground">No categories found.</p>
                ) : (
                  filtered.map((category) => (
                    <div
                      key={category.id}
                      className={`flex items-center gap-3 rounded-lg border p-3 ${category.depth ? "ml-6" : ""}`}
                    >
                      {category.image ? (
                        <img src={category.image} alt="" className="h-12 w-12 shrink-0 rounded object-cover" />
                      ) : (
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded bg-secondary">
                          <ImageIcon className="h-5 w-5 text-muted-foreground" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-medium break-words">{category.name}</p>
                        <p className="text-xs text-muted-foreground break-words">
                          {collectionName(category.collectionId)} • /{category.slug}
                        </p>
                        {category.parentId && (
                          <p className="text-xs text-muted-foreground break-words">
                            Subcategory of {parentName(category.parentId)}
                          </p>
                        )}
                        {category.description && (
                          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                            {category.description}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 flex-col">
                        <Button variant="ghost" size="icon" aria-label={`Edit ${category.name}`} onClick={() => openEdit(category)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="text-destructive" aria-label={`Delete ${category.name}`} onClick={() => setPendingDelete(category)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
              <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Slug</TableHead>
                    <TableHead>Collection</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="w-24"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                        No categories found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filtered.map((category) => (
                      <TableRow key={category.id}>
                        <TableCell className="font-medium">
                          <div className={`flex items-center gap-2 ${category.depth ? "pl-8" : ""}`}>
                            {category.image ? (
                              <img
                                src={category.image}
                                alt=""
                                className="h-8 w-8 rounded object-cover"
                              />
                            ) : (
                              <div className="flex h-8 w-8 items-center justify-center rounded bg-secondary">
                                <ImageIcon className="h-4 w-4 text-muted-foreground" />
                              </div>
                            )}
                            <div>
                              {category.name}
                              {category.parentId && (
                                <p className="text-xs font-normal text-muted-foreground">
                                  Subcategory of {parentName(category.parentId)}
                                </p>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {category.slug}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {collectionName(category.collectionId)}
                        </TableCell>
                        <TableCell className="max-w-xs truncate text-muted-foreground">
                          {category.description || "-"}
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Edit ${category.name}`}
                              onClick={() => openEdit(category)}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive"
                              aria-label={`Delete ${category.name}`}
                              onClick={() => setPendingDelete(category)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Category" : "New Category"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Name *</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Category name"
              />
            </div>
            <div className="space-y-2">
              <Label>Collection</Label>
              <Select
                value={form.collectionId}
                onValueChange={(v) =>
                  setForm({
                    ...form,
                    collectionId: v,
                    parentId: parentOptions(v).some((c) => c.id === form.parentId)
                      ? form.parentId
                      : NO_PARENT,
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={GLOBAL}>All collections</SelectItem>
                  {collections.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.namePlural}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Parent category</Label>
              {hasSubcategories ? (
                <p className="text-sm text-muted-foreground">
                  This category has subcategories, so it stays a top-level one.
                </p>
              ) : (
                <Select
                  value={form.parentId}
                  onValueChange={(v) => setForm({ ...form, parentId: v })}
                >
                  <SelectTrigger aria-label="Parent category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_PARENT}>None (top level)</SelectItem>
                    {parentOptions(form.collectionId).map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Optional description"
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label>Image</Label>
              <div className="flex gap-2">
                <Input
                  value={form.image}
                  onChange={(e) => setForm({ ...form, image: e.target.value })}
                  type="url"
                  inputMode="url"
                  placeholder="Image URL"
                  className="flex-1"
                />
                <Button variant="outline" size="icon" className="shrink-0" aria-label="Choose or upload a photo" onClick={() => setMediaOpen(true)}>
                  <ImageIcon className="h-4 w-4" />
                </Button>
              </div>
              {form.image && (
                <img
                  src={form.image}
                  alt=""
                  className="h-24 w-full rounded-md border object-cover"
                />
              )}
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setShowDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editing ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!pendingDelete} onOpenChange={(o) => !o && setPendingDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete category?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This permanently deletes &quot;{pendingDelete?.name}&quot;.
            {subcategoryCount(pendingDelete?.id) > 0 &&
              ` Its subcategories (${subcategoryCount(pendingDelete?.id)}) are not deleted. They become top-level categories.`}
          </p>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteConfirmed}
              disabled={deleteCategory.isPending}
            >
              {deleteCategory.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <MediaPicker
        open={mediaOpen}
        onClose={() => setMediaOpen(false)}
        type="image"
        onSelect={(media) => {
          setForm((f) => ({ ...f, image: media.url }));
          setMediaOpen(false);
        }}
      />
    </AdminLayout>
  );
};

export default Categories;
