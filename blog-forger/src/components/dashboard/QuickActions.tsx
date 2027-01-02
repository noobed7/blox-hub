import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  FileText,
  Loader2,
  Mail,
  MessageSquare,
  Palette,
  Pencil,
  Plus,
  Settings as SettingsIcon,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useCollectionsList } from "@/hooks/useCollections";
import { useUploadMedia } from "@/hooks/useMedia";
import { useAllPages } from "@/hooks/usePages";
import { useQuickActions, useSaveQuickActions } from "@/hooks/useQuickActions";
import { useSiteUrl } from "@/hooks/useSiteUrl";
import type { QuickAction } from "@/lib/api/quickActions";

const SIMPLE = {
  "new-page": { label: "New page", icon: Plus, to: "/blog-builder" },
  comments: { label: "Comments", icon: MessageSquare, to: "/comments" },
  messages: { label: "Messages", icon: Mail, to: "/feedback" },
  "upload-media": { label: "Upload media", icon: Upload, to: null },
  design: { label: "Design", icon: Palette, to: "/design" },
  settings: { label: "Settings", icon: SettingsIcon, to: "/settings" },
  "view-site": { label: "View site", icon: ExternalLink, to: null },
} as const;

const SIMPLE_TYPES = Object.keys(SIMPLE) as (keyof typeof SIMPLE)[];

const keyOf = (a: QuickAction) =>
  a.type === "new-entry" ? `${a.type}:${a.collectionId}` : a.type === "edit-page" ? `${a.type}:${a.pageId}` : a.type;

export const QuickActions = () => {
  const collectionsQuery = useCollectionsList();
  const pagesQuery = useAllPages();
  const savedQuery = useQuickActions();
  const save = useSaveQuickActions();
  const upload = useUploadMedia();
  const { siteUrl } = useSiteUrl();
  const fileInput = useRef<HTMLInputElement>(null);
  // The list being edited; null while not editing.
  const [draft, setDraft] = useState<QuickAction[] | null>(null);

  const collections = useMemo(() => collectionsQuery.data ?? [], [collectionsQuery.data]);

  // One record per page address: the draft if there is one, as the Pages screen does.
  const pages = useMemo(() => {
    const bySlug = new Map<string, { id: string; ids: string[]; title: string }>();
    for (const p of pagesQuery.data?.pages ?? []) {
      const page = bySlug.get(p.slug) ?? { id: p.id, ids: [], title: p.title };
      page.ids.push(p.id);
      if (p.status === "draft") Object.assign(page, { id: p.id, title: p.title });
      bySlug.set(p.slug, page);
    }
    return [...bySlug.values()];
  }, [pagesQuery.data]);

  const standard: QuickAction[] = [
    ...collections.map((c): QuickAction => ({ type: "new-entry", collectionId: c.id })),
    { type: "view-site" },
  ];
  const current = savedQuery.data?.actions ?? standard;

  const labelOf = (a: QuickAction) => {
    if (a.type === "new-entry") {
      const collection = collections.find((c) => c.id === a.collectionId);
      return collection ? `New ${collection.name.toLowerCase()}` : null;
    }
    if (a.type === "edit-page") {
      const page = pages.find((p) => p.ids.includes(a.pageId));
      if (page) return `Edit ${page.title || "untitled page"}`;
      return pagesQuery.data ? null : "Edit page";
    }
    return SIMPLE[a.type]?.label ?? null;
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    for (const file of files) {
      try {
        await upload.mutateAsync(file);
        toast.success(`Uploaded ${file.name}`);
      } catch (err) {
        toast.error(`${file.name}: ${err instanceof Error ? err.message : "Upload failed"}`);
      }
    }
  };

  const renderShortcut = (a: QuickAction) => {
    const label = labelOf(a);
    if (label === null) return null;
    const key = keyOf(a);

    if (a.type === "new-entry" || a.type === "edit-page") {
      const isNew = a.type === "new-entry";
      const Icon = isNew ? Plus : FileText;
      return (
        <Button asChild key={key} size="lg" variant={isNew ? "default" : "outline"}>
          <Link to={isNew ? `/collections/${a.collectionId}/entries/new` : `/blog-builder?id=${a.pageId}`}>
            <Icon className="mr-2 h-4 w-4 shrink-0" />
            <span className="truncate">{label}</span>
          </Link>
        </Button>
      );
    }

    const { icon: Icon, to } = SIMPLE[a.type];
    const content = (
      <>
        {a.type === "upload-media" && upload.isPending ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <Icon className="mr-2 h-4 w-4" />
        )}
        {label}
      </>
    );

    if (a.type === "upload-media") {
      return (
        <Button
          key={key}
          size="lg"
          variant="outline"
          disabled={upload.isPending}
          onClick={() => fileInput.current?.click()}
        >
          {content}
        </Button>
      );
    }

    return (
      <Button asChild key={key} size="lg" variant="outline">
        {to ? (
          <Link to={to}>{content}</Link>
        ) : (
          <a href={siteUrl} target="_blank" rel="noopener noreferrer">
            {content}
          </a>
        )}
      </Button>
    );
  };

  if (collectionsQuery.isLoading || savedQuery.isLoading) return <Skeleton className="h-11 w-40" />;

  const move = (index: number, by: -1 | 1) => {
    const next = [...draft!];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    setDraft(next);
  };

  const persist = async (actions: QuickAction[] | null) => {
    // An unchanged standard list stays standard, so later collections still show up.
    const isStandard = actions?.map(keyOf).join() === standard.map(keyOf).join();
    try {
      await save.mutateAsync(isStandard ? null : actions);
      setDraft(null);
      toast.success("Shortcuts saved");
    } catch (err) {
      setDraft(null);
      toast.error(err instanceof Error ? err.message : "Could not save your shortcuts");
    }
  };

  if (draft) {
    const chosen = new Set(draft.map(keyOf));
    const groups: { label: string; options: QuickAction[] }[] = [
      { label: "Create", options: standard.filter((a) => a.type === "new-entry") },
      { label: "Edit a page", options: pages.map((p) => ({ type: "edit-page", pageId: p.id })) },
      { label: "Go to", options: SIMPLE_TYPES.map((type) => ({ type })) },
    ];
    const available = groups
      .map((g) => ({ ...g, options: g.options.filter((a) => !chosen.has(keyOf(a))) }))
      .filter((g) => g.options.length > 0);

    return (
      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-base">Edit shortcuts</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 p-4 pt-0 sm:p-6 sm:pt-0">
          {draft.length === 0 ? (
            <p className="text-sm text-muted-foreground">No shortcuts. Add one below.</p>
          ) : (
            <ul className="divide-y">
              {draft.map((a, i) => {
                const label = labelOf(a) ?? "Unavailable";
                return (
                  <li key={keyOf(a)} className="flex items-center gap-1 py-2">
                    <span className="min-w-0 flex-1 truncate text-sm">{label}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-11 w-11 shrink-0"
                      aria-label={`Move ${label} up`}
                      disabled={i === 0}
                      onClick={() => move(i, -1)}
                    >
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-11 w-11 shrink-0"
                      aria-label={`Move ${label} down`}
                      disabled={i === draft.length - 1}
                      onClick={() => move(i, 1)}
                    >
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-11 w-11 shrink-0"
                      aria-label={`Remove ${label}`}
                      onClick={() => setDraft(draft.filter((_, j) => j !== i))}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
          {available.length > 0 && (
            <select
              aria-label="Add a shortcut"
              className="h-11 w-full rounded-md border border-input bg-background px-3 text-base sm:text-sm"
              value=""
              onChange={(e) => {
                const added = available.flatMap((g) => g.options).find((a) => keyOf(a) === e.target.value);
                if (added) setDraft([...draft, added]);
              }}
            >
              <option value="">Add a shortcut…</option>
              {available.map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {g.options.map((a) => (
                    <option key={keyOf(a)} value={keyOf(a)}>
                      {labelOf(a)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          )}
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button size="lg" disabled={save.isPending} onClick={() => persist(draft)}>
              Save shortcuts
            </Button>
            <Button size="lg" variant="outline" onClick={() => setDraft(null)}>
              Cancel
            </Button>
            <Button size="lg" variant="ghost" disabled={save.isPending} onClick={() => persist(null)}>
              Use standard shortcuts
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap [&>a]:w-full sm:[&>a]:w-auto [&>button]:w-full sm:[&>button]:w-auto">
      {collections.length === 0 && (
        <Button asChild size="lg">
          <Link to="/collections">
            <Plus className="mr-2 h-4 w-4" />
            Set up your recipes
          </Link>
        </Button>
      )}
      {current.map(renderShortcut)}
      {/* Not offered if the saved list could not be loaded: saving would overwrite it. */}
      {!savedQuery.isError && (
        <Button
          size="lg"
          variant="ghost"
          onClick={() => setDraft(current.filter((a) => labelOf(a) !== null))}
        >
          <Pencil className="mr-2 h-4 w-4" />
          Edit shortcuts
        </Button>
      )}
      {/* No `capture` attribute: the phone then offers camera, photo library and files. */}
      <input
        ref={fileInput}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/ogg,video/quicktime"
        onChange={handleUpload}
        className="hidden"
      />
    </div>
  );
};
