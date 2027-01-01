import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  CollisionDetection,
  pointerWithin,
  rectIntersection,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { ComponentPalette, getComponentMeta } from "@/components/blog-builder/ComponentPalette";
import {
  SharedInfoContext,
  findInTree,
  mapTree,
  pageCountFor,
  pagesLabel,
  sharedInstances,
  stableStringify,
  stripShared,
  type SharedInfo,
} from "@/components/blog-builder/sharedBlocks";
import { CopyBlocksDialog } from "@/components/blog-builder/CopyBlocksDialog";
import { BuilderCanvas } from "@/components/blog-builder/BuilderCanvas";
import { PropertyPanel } from "@/components/blog-builder/PropertyPanel";
import { TemplateSelector } from "@/components/blog-builder/TemplateSelector";
import { ThemeSelector, themes } from "@/components/blog-builder/ThemeSelector";
import { ComponentPreview } from "@/components/blog-builder/ComponentPreview";
import { BlogComponent, ComponentType, Theme } from "@/components/blog-builder/types";
import { makeDefaultProps, getBinding } from "@/components/blog-builder/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Search,
  Eye,
  Save,
  Upload,
  LayoutTemplate,
  X,
  Monitor,
  ChevronDown,
  Settings as SettingsIcon,
  Loader2,
  FileText,
  GripVertical,
  ExternalLink,
  Database,
  Plus,
  Copy,
  Link2,
} from "lucide-react";
import { toast } from "sonner";
import { templateStore } from "@/lib/templateStore";
import { ApiError } from "@/lib/api";
import {
  useCreatePage,
  usePage,
  useUpdatePage,
} from "@/hooks/usePages";
import { useCreateSharedBlock, useSharedBlocks, SHARED_BLOCKS_QUERY_KEY } from "@/hooks/useSharedBlocks";
import { sharedBlocksApi } from "@/lib/api";
import type { SharedBlockRecord, SharedUpdate, PageStatus } from "@/lib/api/types";
import { useQueryClient } from "@tanstack/react-query";
import { useCollectionsList } from "@/hooks/useCollections";
import { useEntriesList } from "@/hooks/useEntries";
import { useCategoriesList } from "@/hooks/useCategories";
import { useDomainsList } from "@/hooks/useDomains";
import { API_BASE_URL } from "@/lib/api/client";
import { buildSampleContext } from "@/lib/sampleData";
import { buildLivePreviewContext } from "@/lib/livePreview";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type PageMeta = {
  title: string;
  description: string;
  category: string;
};

const EMPTY_META: PageMeta = { title: "", description: "", category: "" };

const BlogBuilder = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const pageIdFromUrl = searchParams.get("id");

  const [components, setComponents] = useState<BlogComponent[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeDrag, setActiveDrag] = useState<{
    label: string;
    icon: React.ReactNode;
  } | null>(null);
  const [selectedTheme, setSelectedTheme] = useState("default");
  const [showPreview, setShowPreview] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showCopy, setShowCopy] = useState(false);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [showSettingsDialog, setShowSettingsDialog] = useState(false);
  const [currentPageId, setCurrentPageId] = useState<string | null>(pageIdFromUrl);
  const [currentTemplateId, setCurrentTemplateId] = useState<string | null>(null);
  const [pageMeta, setPageMeta] = useState<PageMeta>(EMPTY_META);
  const [saveForm, setSaveForm] = useState({ name: "", description: "" });
  const [pendingPublishAfterMeta, setPendingPublishAfterMeta] = useState(false);
  // "Make shared" name prompt, and the "this goes live on other pages" confirmation.
  const [shareTarget, setShareTarget] = useState<{ id: string; name: string } | null>(null);
  const [sharedConfirm, setSharedConfirm] = useState<{
    status: PageStatus;
    updates: SharedUpdate[];
    blocks: { id: string; name: string; pages: SharedBlockRecord["pages"] }[];
  } | null>(null);
  // What each linked block looked like when it was loaded/last saved. Used to tell
  // whether the user really changed it (stale copies must never overwrite newer versions).
  const sharedBase = useRef<Record<string, { updatedAt: string; propsJson: string }>>({});

  // Serialized "last saved/loaded" state, used for unsaved-changes protection.
  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    JSON.stringify({ components: [], meta: EMPTY_META, theme: "default" })
  );

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    })
  );

  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);
  const [mobilePropsOpen, setMobilePropsOpen] = useState(false);

  const pageQuery = usePage(currentPageId);
  const qc = useQueryClient();
  const sharedQuery = useSharedBlocks();
  const createShared = useCreateSharedBlock();
  const createPage = useCreatePage();
  const updatePage = useUpdatePage();
  const collectionsQuery = useCollectionsList();
  const domainsQuery = useDomainsList();

  // If this page is assigned as a collection's single/archive template, expose
  // that collection's fields for binding and a sample entry for preview.
  const templateCollection = useMemo(() => {
    const collections = collectionsQuery.data ?? [];
    if (!currentPageId) return undefined;
    return collections.find(
      (c) =>
        c.singleTemplatePageId === currentPageId ||
        c.archiveTemplatePageId === currentPageId
    );
  }, [collectionsQuery.data, currentPageId]);

  // Which template slot this page fills (drives the banner copy + preview data).
  const templateRole = useMemo<"single" | "archive" | null>(() => {
    if (!templateCollection || !currentPageId) return null;
    if (templateCollection.archiveTemplatePageId === currentPageId) return "archive";
    if (templateCollection.singleTemplatePageId === currentPageId) return "single";
    return null;
  }, [templateCollection, currentPageId]);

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

  // Collection slugs referenced by explicit query bindings anywhere in the tree.
  const referencedCollectionSlugs = useMemo(() => {
    const slugs = new Set<string>();
    const walk = (list: BlogComponent[]) => {
      for (const c of list) {
        const b = getBinding(c.props);
        if (b?.mode === "query" && b.query?.collection) slugs.add(b.query.collection);
        if (c.type === "two-column-layout") {
          walk((c.props.leftContent as BlogComponent[]) ?? []);
          walk((c.props.rightContent as BlogComponent[]) ?? []);
        }
      }
    };
    walk(components);
    return slugs;
  }, [components]);

  // The collection whose real data drives the preview. Prefer the template's
  // own collection; otherwise a collection explicitly referenced on this page;
  // otherwise the sole collection (single-collection tenants "just work").
  const previewCollection = useMemo(() => {
    const cols = collectionsQuery.data ?? [];
    if (templateCollection) return templateCollection;
    const referenced = cols.find((c) => referencedCollectionSlugs.has(c.slug));
    if (referenced) return referenced;
    // Blocks with no collection of their own use the first collection on the
    // public site, so the preview uses it too.
    return cols[0];
  }, [templateCollection, collectionsQuery.data, referencedCollectionSlugs]);

  // List/grid components a pagination control can page through.
  const paginatable = useMemo(() => {
    const out: { id: string; label: string }[] = [];
    const seen: Record<string, number> = {};
    const walk = (list: BlogComponent[]) => {
      for (const c of list) {
        if (
          c.type === "recipe-list" ||
          c.type === "recipe-grid" ||
          c.type === "blog-list"
        ) {
          const base = getComponentMeta(c.type)?.label ?? c.type;
          seen[c.type] = (seen[c.type] ?? 0) + 1;
          out.push({
            id: c.id,
            label: seen[c.type] > 1 ? `${base} #${seen[c.type]}` : base,
          });
        }
        if (c.type === "two-column-layout") {
          walk((c.props.leftContent as BlogComponent[]) ?? []);
          walk((c.props.rightContent as BlogComponent[]) ?? []);
        }
      }
    };
    walk(components);
    return out;
  }, [components]);

  const bindingContext = useMemo(
    () => ({
      fields: templateCollection?.fields ?? [],
      collections: (collectionsQuery.data ?? []).map((c) => ({
        slug: c.slug,
        name: c.namePlural,
      })),
      // On an archive template the "current" collection is meaningful; elsewhere
      // components should target a concrete collection by default.
      currentCollectionSlug:
        templateRole === "archive" ? templateCollection?.slug : undefined,
      paginatable,
    }),
    [templateCollection, templateRole, collectionsQuery.data, paginatable]
  );

  // Real entries + categories for the preview collection, so the builder can
  // preview against actual published content instead of placeholder data.
  const entriesQuery = useEntriesList(previewCollection?.id, { limit: 50 });
  const categoriesQuery = useCategoriesList(previewCollection?.id, {
    enabled: Boolean(previewCollection),
  });

  const previewEntries = useMemo(
    () => entriesQuery.data?.entries ?? [],
    [entriesQuery.data]
  );
  const previewCategories = useMemo(
    () => categoriesQuery.data ?? [],
    [categoriesQuery.data]
  );

  // Binding context plus the preview collection's categories (for the
  // "one chosen category" picker in list settings).
  const panelBindingContext = useMemo(
    () => ({
      ...bindingContext,
      categories: previewCategories.map((c) => ({ slug: c.slug, name: c.name })),
    }),
    [bindingContext, previewCategories]
  );

  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);

  // Default the previewed entry to the first one, and reset when the collection
  // or its entries change.
  useEffect(() => {
    if (previewEntries.length === 0) {
      if (selectedEntryId !== null) setSelectedEntryId(null);
      return;
    }
    if (!previewEntries.some((e) => e.id === selectedEntryId)) {
      setSelectedEntryId(previewEntries[0].id);
    }
  }, [previewEntries, selectedEntryId]);

  // Archive template: which category the preview pretends to be ("" = all entries).
  const [previewCategorySlug, setPreviewCategorySlug] = useState("");
  useEffect(() => {
    if (
      previewCategorySlug &&
      !previewCategories.some((c) => c.slug === previewCategorySlug)
    ) {
      setPreviewCategorySlug("");
    }
  }, [previewCategories, previewCategorySlug]);
  const previewCategory =
    previewCategories.find((c) => c.slug === previewCategorySlug) ?? null;

  // Single template: is any block filled from the recipe being shown?
  const hasEntryBlock = useMemo(() => {
    const walk = (list: BlogComponent[]): boolean =>
      list.some((c) => {
        const b = getBinding(c.props);
        if (b?.mode === "field") return true;
        if (c.type === "post-meta" && b?.mode !== "static") return true;
        if (c.type === "two-column-layout") {
          return (
            walk((c.props.leftContent as BlogComponent[]) ?? []) ||
            walk((c.props.rightContent as BlogComponent[]) ?? [])
          );
        }
        return false;
      });
    return walk(components);
  }, [components]);

  const selectedEntry = useMemo(
    () => previewEntries.find((e) => e.id === selectedEntryId) ?? null,
    [previewEntries, selectedEntryId]
  );

  // Prefer a live context built from real data; fall back to synthetic sample
  // data only when a templated collection has no entries yet.
  const previewContext = useMemo(() => {
    if (!previewCollection) return undefined;
    if (previewEntries.length === 0) {
      return templateCollection ? buildSampleContext(templateCollection) : undefined;
    }
    return buildLivePreviewContext({
      collection: previewCollection,
      entries: previewEntries,
      categories: previewCategories,
      components,
      selectedEntry,
      implicit: templateRole === "archive",
      pageCategory: templateRole === "archive" ? previewCategorySlug || null : null,
    });
  }, [
    previewCollection,
    templateCollection,
    templateRole,
    previewEntries,
    previewCategories,
    components,
    selectedEntry,
    previewCategorySlug,
  ]);

  // Remember the shared version each linked block on the page was loaded at.
  function rememberSharedBase(list: BlogComponent[], versions: Record<string, string>) {
    const next: typeof sharedBase.current = {};
    for (const [id, c] of sharedInstances(list)) {
      const updatedAt = versions[id] ?? sharedBase.current[id]?.updatedAt;
      if (updatedAt) next[id] = { updatedAt, propsJson: stableStringify(c.props) };
    }
    sharedBase.current = next;
  }

  // Hydrate from server when an id is present (or changes).
  useEffect(() => {
    if (currentPageId !== pageIdFromUrl) {
      setCurrentPageId(pageIdFromUrl);
    }
  }, [pageIdFromUrl, currentPageId]);

  useEffect(() => {
    if (!pageQuery.data) return;
    // The server already resolved linked blocks to their current shared version.
    rememberSharedBase(pageQuery.data.content ?? [], pageQuery.data.sharedVersions ?? {});
    setComponents(pageQuery.data.content ?? []);
    setPageMeta({
      title: pageQuery.data.title ?? "",
      description: pageQuery.data.description ?? "",
      category: pageQuery.data.category ?? "",
    });
    setSelectedTheme(pageQuery.data.theme || "default");
    setSavedSnapshot(
      JSON.stringify({
        components: pageQuery.data.content ?? [],
        meta: {
          title: pageQuery.data.title ?? "",
          description: pageQuery.data.description ?? "",
          category: pageQuery.data.category ?? "",
        },
        theme: pageQuery.data.theme || "default",
      })
    );
    setShowTemplates(false);
  }, [pageQuery.data]);

  // If we land on /blog-builder with no id, show the templates picker (the
  // previous default behavior) only on initial mount.
  useEffect(() => {
    if (!pageIdFromUrl) setShowTemplates(true);
  }, [pageIdFromUrl]);

  const findComponent = (id: string | null): BlogComponent | null =>
    id ? findInTree(components, id) : null;

  const selectedComponent = findComponent(selectedId);

  // Shared blocks on this page: name + "on N pages" for the badges and the panel.
  const sharedById = useMemo(
    () => new Map((sharedQuery.data ?? []).map((b) => [b.id, b])),
    [sharedQuery.data]
  );
  const currentSlug = pageQuery.data?.slug;
  const sharedInfoFor = useCallback(
    (sharedId: string): SharedInfo | undefined => {
      const b = sharedById.get(sharedId);
      return { name: b?.name ?? "Shared block", pageCount: pageCountFor(b, currentPageId, currentSlug) };
    },
    [sharedById, currentPageId, currentSlug]
  );

  /** Shared blocks whose content the user changed since load/save. */
  const changedShared = (): SharedUpdate[] => {
    const out: SharedUpdate[] = [];
    for (const [id, c] of sharedInstances(components)) {
      const base = sharedBase.current[id];
      if (base && stableStringify(c.props) !== base.propsJson) {
        out.push({ id, props: c.props, baseUpdatedAt: base.updatedAt });
      }
    }
    return out;
  };
  const selectedChanged = selectedComponent?.sharedId
    ? changedShared().some((u) => u.id === selectedComponent.sharedId)
    : false;

  const isDirty = useMemo(
    () =>
      JSON.stringify({ components, meta: pageMeta, theme: selectedTheme }) !==
      savedSnapshot,
    [components, pageMeta, selectedTheme, savedSnapshot]
  );
  const isDirtyRef = useRef(false);
  isDirtyRef.current = isDirty;

  // Warn before closing/reloading the tab, or following an in-app link, while
  // there are unsaved edits.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!isDirtyRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    const onLinkClick = (e: MouseEvent) => {
      if (!isDirtyRef.current || e.defaultPrevented) return;
      const a = (e.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.origin !== window.location.origin) return;
      if (a.pathname === window.location.pathname && a.search === window.location.search) return;
      if (!confirm("You have unsaved changes. Leave without saving?")) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onLinkClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onLinkClick, true);
    };
  }, []);

  // Close the properties drawer when nothing is selected any more.
  useEffect(() => {
    if (!selectedId) setMobilePropsOpen(false);
  }, [selectedId]);

  // Prefer a specific drop target (an item or a column zone) over the generic
  // "canvas" container, so a new component lands where the pointer is instead
  // of always falling back to the end of the list.
  const collisionDetection: CollisionDetection = useCallback((args) => {
    const pointerCollisions = pointerWithin(args);
    const collisions = pointerCollisions.length
      ? pointerCollisions
      : rectIntersection(args);
    const specific = collisions.filter((c) => c.id !== "canvas");
    return specific.length ? specific : collisions;
  }, []);

  const newId = (type: string) =>
    `${type}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const makeComponent = (type: ComponentType): BlogComponent => ({
    id: newId(type),
    type,
    props: makeDefaultProps(type),
    order: 0,
  });

  // Deep copy with fresh ids (including blocks nested in column layouts).
  const cloneWithNewIds = (c: BlogComponent): BlogComponent => {
    const props: Record<string, unknown> = { ...c.props };
    if (c.type === "two-column-layout") {
      props.leftContent = ((c.props.leftContent as BlogComponent[]) ?? []).map(cloneWithNewIds);
      props.rightContent = ((c.props.rightContent as BlogComponent[]) ?? []).map(cloneWithNewIds);
    }
    return { ...c, id: newId(c.type), props: JSON.parse(JSON.stringify(props)) };
  };

  const scrollToBlock = (id: string) => {
    window.setTimeout(() => {
      document
        .querySelector(`[data-block-id="${id}"]`)
        ?.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 120);
  };

  // Tap/click in the palette: insert after the selected block (or at the end).
  const handleAddComponent = (type: ComponentType) => {
    const nc = makeComponent(type);
    const nested = selectedId ? findNested(selectedId) : null;
    const anchorId = nested ? nested.parentId : selectedId;
    setComponents((prev) => {
      const at = anchorId ? prev.findIndex((c) => c.id === anchorId) : -1;
      const next = [...prev];
      next.splice(at === -1 ? next.length : at + 1, 0, nc);
      return reindex(next);
    });
    setSelectedId(nc.id);
    setMobilePaletteOpen(false);
    scrollToBlock(nc.id);
    toast.success(`${getComponentMeta(type)?.label ?? "Block"} added`);
  };

  // Re-link blocks that carry a sharedId to the current shared library: they take the
  // library's current content. A sharedId that no longer exists becomes independent.
  const linkToLibrary = (block: BlogComponent): BlogComponent => {
    const library = new Map((sharedQuery.data ?? []).map((b) => [b.id, b]));
    return mapTree([block], (c) => {
      if (!c.sharedId) return c;
      const entry = library.get(c.sharedId);
      if (!entry) return stripShared(c);
      if (!sharedBase.current[entry.id]) {
        sharedBase.current[entry.id] = {
          updatedAt: entry.updatedAt,
          propsJson: stableStringify(entry.props),
        };
      }
      return { ...c, type: entry.type, props: JSON.parse(JSON.stringify(entry.props)) };
    })[0];
  };

  // Copy a styled block from another page or template.
  const handleCopyBlock = (
    source: BlogComponent,
    { replace, linked }: { replace: boolean; linked: boolean }
  ) => {
    const copy = linked
      ? linkToLibrary(cloneWithNewIds(source))
      : mapTree([cloneWithNewIds(source)], stripShared)[0];
    // A pagination link to a list that isn't on this page falls back to automatic.
    const binding = copy.props.binding as { query?: { target?: string } } | undefined;
    if (binding?.query?.target && !components.some((c) => c.id === binding.query?.target)) {
      copy.props = { ...copy.props, binding: { ...binding, query: { ...binding.query, target: undefined } } };
    }
    const before = components;
    setComponents((prev) => {
      const next = [...prev];
      const existing = replace ? next.findIndex((c) => c.type === copy.type) : -1;
      if (existing !== -1) {
        next[existing] = copy;
        return reindex(next);
      }
      // Headers belong at the top, footers at the bottom, the rest after the selection.
      const selected = next.findIndex((c) => c.id === selectedId);
      const at =
        copy.type === "header" ? 0
        : copy.type === "footer" || selected === -1 ? next.length
        : selected + 1;
      next.splice(at, 0, copy);
      return reindex(next);
    });
    setSelectedId(copy.id);
    setMobilePaletteOpen(false);
    scrollToBlock(copy.id);
    toast.success(
      copy.sharedId
        ? `${replace ? "Block replaced" : "Block added"} - linked to shared block`
        : replace ? "Block replaced" : "Block copied",
      {
        duration: 8000,
        action: { label: "Undo", onClick: () => setComponents(before) },
      }
    );
  };

  const handleMoveComponent = (id: string, dir: -1 | 1) => {
    const top = components.findIndex((c) => c.id === id);
    if (top !== -1) {
      const to = top + dir;
      if (to < 0 || to >= components.length) return;
      setComponents((prev) => reindex(arrayMove(prev, top, to)));
      scrollToBlock(id);
      return;
    }
    const nested = findNested(id);
    if (!nested) return;
    setComponents((prev) =>
      prev.map((c) => {
        if (c.id !== nested.parentId) return c;
        const list = [...((c.props[nested.zone] as BlogComponent[]) || [])];
        const to = nested.index + dir;
        if (to < 0 || to >= list.length) return c;
        return { ...c, props: { ...c.props, [nested.zone]: arrayMove(list, nested.index, to) } };
      })
    );
  };

  const handleDuplicateComponent = (id: string) => {
    const top = components.findIndex((c) => c.id === id);
    if (top !== -1) {
      const copy = cloneWithNewIds(components[top]);
      setComponents((prev) => {
        const next = [...prev];
        next.splice(top + 1, 0, copy);
        return reindex(next);
      });
      setSelectedId(copy.id);
      scrollToBlock(copy.id);
      toast.success("Block duplicated");
      return;
    }
    const nested = findNested(id);
    if (!nested) return;
    const parent = components.find((c) => c.id === nested.parentId);
    const original = ((parent?.props[nested.zone] as BlogComponent[]) || [])[nested.index];
    if (original) {
      const copy = cloneWithNewIds(original);
      insertIntoZone(nested.parentId, nested.zone, copy, nested.index + 1);
      setSelectedId(copy.id);
      toast.success("Block duplicated");
    }
  };

  const reindex = (list: BlogComponent[]) =>
    list.map((c, i) => ({ ...c, order: i }));

  // Locate an id inside a two-column layout's zones.
  const findNested = (
    id: string
  ): { parentId: string; zone: "leftContent" | "rightContent"; index: number } | null => {
    for (const c of components) {
      if (c.type !== "two-column-layout") continue;
      const left = (c.props.leftContent as BlogComponent[]) || [];
      const li = left.findIndex((n) => n.id === id);
      if (li !== -1) return { parentId: c.id, zone: "leftContent", index: li };
      const right = (c.props.rightContent as BlogComponent[]) || [];
      const ri = right.findIndex((n) => n.id === id);
      if (ri !== -1) return { parentId: c.id, zone: "rightContent", index: ri };
    }
    return null;
  };

  const insertIntoZone = (
    parentId: string,
    zone: "leftContent" | "rightContent",
    component: BlogComponent,
    index: number
  ) => {
    setComponents((prev) =>
      prev.map((c) => {
        if (c.id === parentId && c.type === "two-column-layout") {
          const content = [...((c.props[zone] as BlogComponent[]) || [])];
          const at = Math.min(Math.max(index, 0), content.length);
          content.splice(at, 0, component);
          return { ...c, props: { ...c.props, [zone]: content } };
        }
        return c;
      })
    );
  };

  const handleDragStart = (event: DragStartEvent) => {
    const data = event.active.data.current;
    if (data?.isNew) {
      const meta = getComponentMeta(data.type as ComponentType);
      setActiveDrag({
        label: meta?.label ?? "Component",
        icon: meta?.icon ?? <GripVertical className="h-4 w-4" />,
      });
      return;
    }
    const component = findComponent(String(event.active.id));
    const meta = component ? getComponentMeta(component.type) : undefined;
    setActiveDrag({
      label: meta?.label ?? "Component",
      icon: meta?.icon ?? <GripVertical className="h-4 w-4" />,
    });
  };

  const handleDragCancel = () => setActiveDrag(null);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveDrag(null);
    if (!over) return;

    const activeData = active.data.current;
    const overId = String(over.id);

    // Insert after the hovered item when the drop point is past its vertical
    // midpoint; otherwise before it.
    const dropIsAfter = (() => {
      const activeRect = active.rect.current.translated;
      const overRect = over.rect;
      if (!activeRect || !overRect) return false;
      const activeCenter = activeRect.top + activeRect.height / 2;
      const overCenter = overRect.top + overRect.height / 2;
      return activeCenter > overCenter;
    })();

    if (activeData?.isNew) {
      const newComponent = makeComponent(activeData.type as ComponentType);

      // Dropped on an empty column zone.
      if (overId.endsWith("-left") || overId.endsWith("-right")) {
        const parentId = overId.replace(/-(left|right)$/, "");
        const zone = overId.endsWith("-left") ? "leftContent" : "rightContent";
        insertIntoZone(parentId, zone, newComponent, Number.MAX_SAFE_INTEGER);
        setSelectedId(newComponent.id);
        return;
      }

      // Dropped over a component that lives inside a column zone.
      const nested = findNested(overId);
      if (nested) {
        insertIntoZone(
          nested.parentId,
          nested.zone,
          newComponent,
          nested.index + (dropIsAfter ? 1 : 0)
        );
        setSelectedId(newComponent.id);
        return;
      }

      // Dropped over a top-level component → insert at that position.
      const topIndex = components.findIndex((c) => c.id === overId);
      if (topIndex !== -1) {
        setComponents((prev) => {
          const next = [...prev];
          next.splice(topIndex + (dropIsAfter ? 1 : 0), 0, newComponent);
          return reindex(next);
        });
        setSelectedId(newComponent.id);
        return;
      }

      // Fallback (empty canvas / gaps) → append to the end.
      setComponents((prev) => reindex([...prev, newComponent]));
      setSelectedId(newComponent.id);
      return;
    }

    // Reordering existing top-level components.
    if (active.id !== over.id) {
      setComponents((items) => {
        const oldIndex = items.findIndex((i) => i.id === active.id);
        if (oldIndex === -1) return items;
        let newIndex = items.findIndex((i) => i.id === over.id);
        if (newIndex === -1) newIndex = items.length - 1;
        return reindex(arrayMove(items, oldIndex, newIndex));
      });
    }
  };

  // Editing a linked block updates every instance of it on this page too, so the
  // page never shows two versions of the same shared block.
  const handleUpdateComponent = useCallback(
    (id: string, props: Record<string, unknown>) => {
      setComponents((prev) => {
        const sharedId = findInTree(prev, id)?.sharedId;
        return mapTree(prev, (c) =>
          c.id === id || (sharedId && c.sharedId === sharedId) ? { ...c, props } : c
        );
      });
    },
    []
  );

  // ----- Shared blocks: make shared / make independent ----------------------------

  const handleMakeShared = async () => {
    if (!shareTarget) return;
    const block = findComponent(shareTarget.id);
    const name = shareTarget.name.trim();
    if (!block || !name) {
      toast.error("Give the shared block a name");
      return;
    }
    try {
      const created = await createShared.mutateAsync({
        name,
        type: block.type,
        props: block.props,
      });
      sharedBase.current[created.id] = {
        updatedAt: created.updatedAt,
        propsJson: stableStringify(block.props),
      };
      setComponents((prev) =>
        mapTree(prev, (c) => (c.id === block.id ? { ...c, sharedId: created.id } : c))
      );
      setShareTarget(null);
      toast.success(`"${name}" is now shared. Save the page to keep it.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not share this block");
    }
  };

  const handleMakeIndependent = (id: string) => {
    setComponents((prev) => mapTree(prev, (c) => (c.id === id ? stripShared(c) : c)));
    toast.success("Now independent. It keeps its look but no longer follows the shared block.");
  };

  const handleDeleteComponent = useCallback(
    (id: string) => {
      const before = components;
      toast("Block deleted", {
        duration: 8000,
        action: { label: "Undo", onClick: () => setComponents(before) },
      });
      const mainComponent = components.find((c) => c.id === id);
      if (mainComponent) {
        setComponents((prev) => prev.filter((c) => c.id !== id));
        if (selectedId === id) setSelectedId(null);
        return;
      }
      setComponents((prev) =>
        prev.map((c) => {
          if (c.type === "two-column-layout") {
            const leftContent = (c.props.leftContent as BlogComponent[]) || [];
            const rightContent = (c.props.rightContent as BlogComponent[]) || [];
            return {
              ...c,
              props: {
                ...c.props,
                leftContent: leftContent.filter((item) => item.id !== id),
                rightContent: rightContent.filter((item) => item.id !== id),
              },
            };
          }
          return c;
        })
      );
      if (selectedId === id) setSelectedId(null);
    },
    [selectedId, components]
  );

  useEffect(() => {
    const handleNestedSelect = (e: Event) => {
      const customEvent = e as CustomEvent;
      setSelectedId(customEvent.detail.id);
    };
    const handleNestedDelete = (e: Event) => {
      const customEvent = e as CustomEvent;
      handleDeleteComponent(customEvent.detail.id);
    };

    window.addEventListener("component-select", handleNestedSelect);
    window.addEventListener("component-delete", handleNestedDelete);
    return () => {
      window.removeEventListener("component-select", handleNestedSelect);
      window.removeEventListener("component-delete", handleNestedDelete);
    };
  }, [handleDeleteComponent]);

  useEffect(() => {
    if (showPreview) {
      const previewElement = document.getElementById("full-screen-preview");
      const currentTheme = themes.find((t) => t.id === selectedTheme);
      if (previewElement && currentTheme) {
        setTimeout(() => applyThemeToElement(previewElement, currentTheme), 0);
      }
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") setShowPreview(false);
      };
      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }
  }, [showPreview, selectedTheme]);

  // Re-apply the selected theme to the canvas on load and whenever the theme or
  // the rendered components change (the canvas node is remounted with content).
  useEffect(() => {
    const canvasElement = document.getElementById("blog-builder-canvas");
    const currentTheme = themes.find((t) => t.id === selectedTheme);
    if (canvasElement && currentTheme) {
      setTimeout(() => applyThemeToElement(canvasElement, currentTheme), 0);
    }
  }, [selectedTheme, components]);

  const handleSelectTemplate = (templateComponents: BlogComponent[], templateId?: string) => {
    if (
      components.length > 0 &&
      !confirm("Replace the current page content with this template?")
    ) {
      return;
    }
    setSelectedId(null);
    // Templates saved in the browser may contain links to shared blocks.
    setComponents(templateComponents.map((c) => linkToLibrary(c)));
    setCurrentTemplateId(templateId || null);
    setShowTemplates(false);
  };

  const applyThemeToElement = (element: HTMLElement, theme: Theme) => {
    element.style.setProperty("--primary", theme.colors.primary);
    element.style.setProperty("--secondary", theme.colors.secondary);
    element.style.setProperty("--background", theme.colors.background);
    element.style.setProperty("--foreground", theme.colors.text);
    element.style.setProperty("--accent", theme.colors.accent);
    // Same font keys and stacks as backend/src/render/themes.ts (fontStack).
    const stack = (key: string | undefined) =>
      ({ serif: "Lora, serif", "sans-serif": "Inter, sans-serif", literata: "Literata, serif", jost: "Jost, sans-serif", playfair: '"Playfair Display", serif' } as Record<string, string>)[key ?? ""] ?? "Inter, sans-serif";
    element.style.setProperty("--font-heading", stack(theme.fonts.heading));
    element.style.setProperty("--font-body", stack(theme.fonts.body));
    element.style.setProperty("--font-ui", stack(theme.fonts.ui ?? theme.fonts.body));
    element.style.fontWeight = theme.fonts.bodyWeight ? String(theme.fonts.bodyWeight) : "";
  };

  const handleThemeChange = (theme: Theme) => {
    setSelectedTheme(theme.id);
    const canvasElement = document.getElementById("blog-builder-canvas");
    if (canvasElement) applyThemeToElement(canvasElement, theme);
    const previewElement = document.getElementById("full-screen-preview");
    if (previewElement) applyThemeToElement(previewElement, theme);
    toast.success(`Theme "${theme.name}" applied`);
  };

  // ----- Save / Publish to backend -------------------------------------------------

  const persistPage = async (status: PageStatus, confirmedShared = false) => {
    if (components.length === 0) {
      toast.error("Add some components before saving");
      return;
    }
    if (!pageMeta.title.trim()) {
      // Defer until the user fills the meta dialog. If publishing, mark intent.
      setPendingPublishAfterMeta(status === "published");
      setShowSettingsDialog(true);
      return;
    }

    // A changed shared block goes live on every page using it, so other pages
    // affected must be shown and confirmed before anything is sent.
    const updates = changedShared();
    if (updates.length > 0 && !confirmedShared) {
      try {
        const fresh = await qc.fetchQuery({
          queryKey: SHARED_BLOCKS_QUERY_KEY,
          queryFn: () => sharedBlocksApi.list(),
          staleTime: 0,
        });
        const blocks = updates
          .map((u) => {
            const b = fresh.find((x) => x.id === u.id);
            return {
              id: u.id,
              name: b?.name ?? "Shared block",
              pages: (b?.pages ?? []).filter(
                (p) => p.id !== currentPageId && p.slug !== currentSlug
              ),
            };
          })
          .filter((b) => b.pages.length > 0);
        if (blocks.length > 0) {
          setSharedConfirm({ status, updates, blocks });
          return;
        }
      } catch {
        toast.error("Could not check which pages use the shared block you changed. Nothing was saved.");
        return;
      }
    }

    const payload = {
      ...(updates.length > 0 ? { sharedUpdates: updates } : {}),
      title: pageMeta.title.trim(),
      description: pageMeta.description.trim() || undefined,
      // "" (not undefined) on update so a cleared category is actually cleared.
      category: currentPageId ? pageMeta.category.trim() : pageMeta.category.trim() || undefined,
      content: components,
      theme: selectedTheme,
      status,
    };

    const snapshotAtSave = JSON.stringify({
      components,
      meta: pageMeta,
      theme: selectedTheme,
    });

    try {
      if (currentPageId) {
        const result = await updatePage.mutateAsync({
          id: currentPageId,
          input: payload,
        });
        toast.success(
          status === "published" ? "Page published" : "Draft saved"
        );
        rememberSharedBase(result.draft.content ?? [], result.draft.sharedVersions ?? {});
        qc.invalidateQueries({ queryKey: SHARED_BLOCKS_QUERY_KEY });
        // Keep editing the draft id (stable across saves)
        setCurrentPageId(result.draft.id);
        setSavedSnapshot(snapshotAtSave);
        setSearchParams({ id: result.draft.id }, { replace: true });
      } else {
        const result = await createPage.mutateAsync(payload);
        toast.success(
          status === "published" ? "Page created and published" : "Draft created"
        );
        rememberSharedBase(result.draft.content ?? [], result.draft.sharedVersions ?? {});
        qc.invalidateQueries({ queryKey: SHARED_BLOCKS_QUERY_KEY });
        setCurrentPageId(result.draft.id);
        setSavedSnapshot(snapshotAtSave);
        setSearchParams({ id: result.draft.id }, { replace: true });
      }
    } catch (err) {
      const message =
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "Failed to save page";
      toast.error(message);
    }
  };

  const handleSaveDraft = () => persistPage("draft");
  const handlePublish = () => persistPage("published");

  const handleConfirmMeta = async () => {
    if (!pageMeta.title.trim()) {
      toast.error("A title is required to save this page");
      return;
    }
    setShowSettingsDialog(false);
    const status = pendingPublishAfterMeta ? "published" : "draft";
    setPendingPublishAfterMeta(false);
    await persistPage(status);
  };

  // ----- Local "Save as Template" --------------------------------------------------

  const handleSaveAsTemplate = () => {
    if (components.length === 0) {
      toast.error("Add some components before saving a template");
      return;
    }
    if (currentTemplateId) {
      const existing = templateStore.getById(currentTemplateId);
      if (existing) {
        templateStore.update(currentTemplateId, {
          components: [...components],
          theme: selectedTheme,
        });
        toast.success(`Template "${existing.name}" updated`);
        return;
      }
    }
    setSaveForm({ name: "", description: "" });
    setShowSaveDialog(true);
  };

  const handleSaveTemplate = () => {
    if (!saveForm.name.trim()) {
      toast.error("Please enter a template name");
      return;
    }
    const newTemplate = templateStore.create({
      name: saveForm.name,
      description: saveForm.description,
      components: [...components],
      theme: selectedTheme,
    });
    setCurrentTemplateId(newTemplate.id);
    setShowSaveDialog(false);
    toast.success(`Template "${saveForm.name}" saved locally`);
  };

  const handleNewPage = () => {
    if (isDirty) {
      if (
        !confirm(
          "Start a new page? Any unsaved changes to the current page will be lost."
        )
      ) {
        return;
      }
    }
    setComponents([]);
    setSelectedId(null);
    setCurrentPageId(null);
    setCurrentTemplateId(null);
    setPageMeta(EMPTY_META);
    setSelectedTheme("default");
    setSavedSnapshot(
      JSON.stringify({ components: [], meta: EMPTY_META, theme: "default" })
    );
    navigate("/blog-builder", { replace: true });
    setShowTemplates(true);
  };

  const isLoadingExisting = Boolean(pageIdFromUrl) && pageQuery.isLoading;
  const loadError =
    pageQuery.error instanceof ApiError && pageQuery.error.status === 404
      ? "Page not found."
      : pageQuery.error instanceof Error
        ? pageQuery.error.message
        : null;

  const isSaving = createPage.isPending || updatePage.isPending;
  const subtitle = currentPageId
    ? pageMeta.title
      ? `Editing "${pageMeta.title}"`
      : "Editing existing page"
    : "Design your blog with drag and drop";

  // Shared panel bodies so the desktop rail and the mobile drawers render the
  // same UI without duplicating markup (only one copy is mounted at a time).
  const paletteContent = (
    <div className="flex h-full flex-col">
      <div className="p-3 border-b border-border">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search components..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8 h-11 lg:h-9 text-base lg:text-sm"
          />
        </div>
      </div>
      <Tabs defaultValue="components" className="flex-1 flex flex-col min-h-0">
        <TabsList className="mx-3 mt-2 flex-shrink-0 h-11 lg:h-10">
          <TabsTrigger value="components" className="flex-1">Components</TabsTrigger>
          <TabsTrigger value="theme" className="flex-1">Theme</TabsTrigger>
        </TabsList>
        <TabsContent value="components" className="flex-1 m-0 overflow-hidden">
          <ScrollArea className="h-full">
            <div className="p-3">
              <ComponentPalette
                searchQuery={searchQuery}
                onAdd={handleAddComponent}
                onAddShared={(b) => handleCopyBlock(b, { replace: false, linked: true })}
              />
            </div>
          </ScrollArea>
        </TabsContent>
        <TabsContent value="theme" className="flex-1 m-0 overflow-hidden">
          <ScrollArea className="h-full">
            <div className="p-3">
              <ThemeSelector selectedTheme={selectedTheme} onSelect={handleThemeChange} />
            </div>
          </ScrollArea>
        </TabsContent>
      </Tabs>
    </div>
  );

  const propertyContent = (
    <PropertyPanel
      component={selectedComponent}
      onUpdate={handleUpdateComponent}
      onDelete={handleDeleteComponent}
      bindingContext={panelBindingContext}
      onDone={() => setMobilePropsOpen(false)}
      shared={
        selectedComponent?.sharedId
          ? { info: sharedInfoFor(selectedComponent.sharedId)!, changed: selectedChanged }
          : null
      }
      onMakeShared={() =>
        selectedComponent &&
        setShareTarget({
          id: selectedComponent.id,
          name: getComponentMeta(selectedComponent.type)?.label ?? "",
        })
      }
      onMakeIndependent={() => selectedComponent && handleMakeIndependent(selectedComponent.id)}
    />
  );

  const canvasBody = (
    <div
      id="blog-builder-canvas"
      className="mx-auto transition-colors duration-300"
      style={{
        backgroundColor: "hsl(var(--background))",
        color: "hsl(var(--foreground))",
      }}
    >
      {isLoadingExisting ? (
        <div className="space-y-3 p-6">
          <Skeleton className="h-8 w-1/2" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : loadError ? (
        <div className="p-8 text-sm text-destructive">{loadError}</div>
      ) : (
        <SharedInfoContext.Provider value={sharedInfoFor}>
        <BuilderCanvas
          components={components}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onDelete={handleDeleteComponent}
          onMove={handleMoveComponent}
          onDuplicate={handleDuplicateComponent}
          onEdit={(id) => {
            setSelectedId(id);
            setMobilePropsOpen(true);
          }}
          dataContext={previewContext}
        />
        </SharedInfoContext.Provider>
      )}
    </div>
  );

  return (
    <AdminLayout title="Blog Builder" subtitle={subtitle}>
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <div className="flex gap-4 pb-20 lg:pb-0 lg:h-[calc(100vh-140px)]">
          {/* Left Panel - Components (desktop only) */}
          {isDesktop && (
            <div className="w-72 flex-shrink-0 bg-card border border-border rounded-lg overflow-hidden flex flex-col">
              {paletteContent}
            </div>
          )}

          {/* Center - Canvas */}
          <div className="flex-1 flex flex-col min-w-0">
            <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
              <div className="flex gap-2 flex-wrap">
                <Dialog open={showTemplates} onOpenChange={setShowTemplates}>
                  <DialogTrigger asChild>
                    <Button variant="outline" size="sm" className="h-11 lg:h-9">
                      <LayoutTemplate className="h-4 w-4 mr-2" /> Templates
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-4xl max-h-[90dvh] flex flex-col overflow-hidden w-[calc(100vw-1rem)] p-4 sm:p-6">
                    <DialogHeader>
                      <DialogTitle>Choose a Template</DialogTitle>
                    </DialogHeader>
                    <TemplateSelector
                      onSelect={handleSelectTemplate}
                      onClose={() => setShowTemplates(false)}
                    />
                  </DialogContent>
                </Dialog>
                <Button variant="outline" size="sm" className="h-11 lg:h-9" onClick={() => setShowCopy(true)}>
                  <Copy className="h-4 w-4 mr-2" /> Copy block
                </Button>
                <CopyBlocksDialog
                  open={showCopy}
                  onOpenChange={setShowCopy}
                  currentPageId={currentPageId}
                  components={components}
                  onCopy={handleCopyBlock}
                />
                <Button variant="outline" size="sm" className="h-11 lg:h-9" onClick={handleNewPage}>
                  New
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-11 lg:h-9"
                  onClick={() => setShowSettingsDialog(true)}
                >
                  <SettingsIcon className="h-4 w-4 mr-2" /> Page settings
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="hidden lg:inline-flex"
                  onClick={() => setShowPreview(!showPreview)}
                >
                  <Eye className="h-4 w-4 mr-2" /> Preview
                </Button>
              </div>
              <div className="flex gap-2 items-center">
                {isDirty && (
                  <Badge variant="outline" className="font-normal text-amber-600 border-amber-600/40">
                    Unsaved changes
                  </Badge>
                )}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" className="h-11 lg:h-9">
                      More <ChevronDown className="ml-2 h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem className="min-h-11 lg:min-h-0" onSelect={handleSaveAsTemplate}>
                      <FileText className="h-4 w-4 mr-2" />
                      Save as template (local)
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <div className="hidden lg:flex gap-2">
                  <Button variant="outline" size="sm" onClick={handleSaveDraft} disabled={isSaving}>
                    {isSaving ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4 mr-2" />
                    )}
                    {currentPageId ? "Save draft" : "Save"}
                  </Button>
                  <Button size="sm" onClick={handlePublish} disabled={isSaving}>
                    {isSaving ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4 mr-2" />
                    )}
                    Publish
                  </Button>
                </div>
              </div>
            </div>

            {templateCollection && (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Database className="h-4 w-4 text-primary" />
                  <span>
                    <span className="font-medium">
                      {templateRole === "archive"
                        ? `This page lists all ${templateCollection.namePlural.toLowerCase()}`
                        : `This page shows one ${templateCollection.name.toLowerCase()}`}
                    </span>
                    . You are editing its template.
                  </span>
                  {previewEntries.length === 0 ? (
                    <Badge variant="outline" className="font-normal">
                      No entries yet — showing sample data
                    </Badge>
                  ) : templateRole === "archive" ? (
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-muted-foreground">Preview:</span>
                      <Select
                        value={previewCategorySlug || "__all"}
                        onValueChange={(v) => setPreviewCategorySlug(v === "__all" ? "" : v)}
                      >
                        <SelectTrigger className="h-11 lg:h-8 w-full max-w-[220px] lg:w-[200px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__all">All {templateCollection.namePlural.toLowerCase()}</SelectItem>
                          {previewCategories.map((c) => (
                            <SelectItem key={c.id} value={c.slug}>
                              {c.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-muted-foreground">Preview with:</span>
                      <Select
                        value={selectedEntryId ?? undefined}
                        onValueChange={setSelectedEntryId}
                      >
                        <SelectTrigger className="h-11 lg:h-8 w-full max-w-[220px] lg:w-[200px]">
                          <SelectValue placeholder="Select entry" />
                        </SelectTrigger>
                        <SelectContent>
                          {previewEntries.map((e) => (
                            <SelectItem key={e.id} value={e.id}>
                              {e.title}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-11 lg:h-9"
                  disabled={templateRole === "single" && !selectedEntry}
                  title={
                    templateRole === "single"
                      ? selectedEntry
                        ? "Open the previewed entry on the live site"
                        : "Add a published entry to preview this single template"
                      : "Open the live archive in a new tab"
                  }
                  onClick={() => {
                    const url =
                      templateRole === "single" && selectedEntry
                        ? `${publicBase}/${templateCollection.basePath}/${selectedEntry.slug}`
                        : previewCategory
                          ? `${publicBase}/${templateCollection.basePath}/${templateCollection.categoryBasePath}/${previewCategory.slug}`
                          : `${publicBase}/${templateCollection.basePath}`;
                    window.open(url, "_blank", "noopener,noreferrer");
                  }}
                >
                  <ExternalLink className="mr-2 h-4 w-4" />
                  View live
                </Button>
              </div>
            )}

            {templateCollection && templateRole === "single" && !hasEntryBlock && (
              <div className="mb-3 rounded-lg border-2 border-amber-500 bg-amber-50 px-4 py-2.5 text-sm text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">
                Nothing on this page is connected to the {templateCollection.name.toLowerCase()}, so every{" "}
                {templateCollection.name.toLowerCase()} will look the same and changing the preview does nothing.
                To fix it, select a block (for example a title, image or text), open its settings and
                connect it to a {templateCollection.name.toLowerCase()} field.
              </div>
            )}

            {isDesktop ? (
              <ScrollArea className="flex-1 bg-muted/30 rounded-lg p-4">
                {canvasBody}
              </ScrollArea>
            ) : (
              <div className="bg-muted/30 rounded-lg p-1 overflow-x-clip">{canvasBody}</div>
            )}
          </div>

          {/* Right Panel - Properties (desktop only) */}
          {isDesktop && (
            <div className="w-80 flex-shrink-0 bg-card border border-border rounded-lg overflow-hidden">
              {propertyContent}
            </div>
          )}
        </div>

        {/* Mobile drawers for palette + properties */}
        {!isDesktop && (
          <>
            <Sheet open={mobilePaletteOpen} onOpenChange={setMobilePaletteOpen}>
              <SheetContent side="left" className="w-[88vw] max-w-sm p-0 flex flex-col h-[100dvh]">
                <SheetHeader className="p-3 pr-12 border-b border-border text-left">
                  <SheetTitle>Tap a block to add it</SheetTitle>
                </SheetHeader>
                <div className="flex-1 min-h-0">{paletteContent}</div>
              </SheetContent>
            </Sheet>

            <Sheet open={mobilePropsOpen} onOpenChange={setMobilePropsOpen}>
              <SheetContent side="right" className="w-full max-w-md p-0 flex flex-col h-[100dvh]">
                <SheetHeader className="p-3 pr-12 border-b border-border text-left">
                  <SheetTitle>Edit block</SheetTitle>
                </SheetHeader>
                <div className="flex-1 min-h-0 overflow-hidden">
                  {propertyContent}
                </div>
              </SheetContent>
            </Sheet>

            {/* Always-reachable action bar */}
            <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 border-t border-border bg-background/95 backdrop-blur p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
              <Button
                className="h-11 px-3"
                onClick={() => setMobilePaletteOpen(true)}
                aria-label="Add block"
              >
                <Plus className="h-5 w-5 mr-1" /> Add
              </Button>
              <Button
                variant="outline"
                className="h-11 w-11 p-0"
                onClick={() => setShowPreview(true)}
                aria-label="Preview"
              >
                <Eye className="h-5 w-5" />
              </Button>
              <Button
                variant="outline"
                className="h-11 flex-1 px-2"
                onClick={handleSaveDraft}
                disabled={isSaving}
              >
                {isSaving ? (
                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                ) : (
                  <Save className="h-4 w-4 mr-1" />
                )}
                Save
                {isDirty && <span className="ml-1 h-2 w-2 rounded-full bg-amber-500" aria-label="unsaved" />}
              </Button>
              <Button className="h-11 flex-1 px-2" onClick={handlePublish} disabled={isSaving}>
                <Upload className="h-4 w-4 mr-1" /> Publish
              </Button>
            </div>
          </>
        )}

        <DragOverlay dropAnimation={null}>
          {activeDrag ? (
            <div className="flex items-center gap-2 rounded-lg border border-primary/60 bg-card px-3 py-2 shadow-xl cursor-grabbing">
              <div className="p-1.5 rounded-md bg-primary/10 text-primary">
                {activeDrag.icon}
              </div>
              <span className="text-sm font-medium">{activeDrag.label}</span>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {/* Make shared: ask for a name */}
      <Dialog open={Boolean(shareTarget)} onOpenChange={(o) => !o && setShareTarget(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto w-[calc(100vw-1rem)] sm:w-full">
          <DialogHeader>
            <DialogTitle>Make this block shared</DialogTitle>
            <DialogDescription>
              A shared block is one block you can add to several pages. When you change it
              on one page, it changes on every page that uses it. Give it a name so you
              can recognise it later.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label>Name *</Label>
            <Input
              value={shareTarget?.name ?? ""}
              onChange={(e) => shareTarget && setShareTarget({ ...shareTarget, name: e.target.value })}
              placeholder="e.g. Main footer"
              className="h-11 text-base lg:h-10 lg:text-sm"
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button variant="outline" className="h-11 lg:h-10" onClick={() => setShareTarget(null)}>
              Cancel
            </Button>
            <Button className="h-11 lg:h-10" onClick={handleMakeShared} disabled={createShared.isPending || !shareTarget?.name.trim()}>
              {createShared.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Make shared
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* A changed shared block goes live on other pages: list them and confirm */}
      <Dialog open={Boolean(sharedConfirm)} onOpenChange={(o) => !o && setSharedConfirm(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto w-[calc(100vw-1rem)] sm:w-full border-2 border-violet-500">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Link2 className="h-5 w-5 text-violet-600" /> This changes other pages too
            </DialogTitle>
            <DialogDescription>
              You changed a shared block. The change goes live on all of the pages below
              right now, even if you only save a draft of this page.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {sharedConfirm?.blocks.map((b) => (
              <div key={b.id} className="space-y-1.5">
                <p className="text-sm font-semibold">
                  {b.name} <span className="font-normal text-muted-foreground">- also used on {pagesLabel(b.pages.length)}</span>
                </p>
                <ul className="space-y-1">
                  {b.pages.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm">
                      <span className="truncate">{p.title}</span>
                      <Badge variant={p.published ? "default" : "outline"} className="shrink-0 font-normal">
                        {p.published ? "Live now" : "Draft, not published"}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="h-11 lg:h-10" onClick={() => setSharedConfirm(null)}>
              Cancel
            </Button>
            <Button
              className="h-11 lg:h-10 bg-violet-600 text-white hover:bg-violet-700"
              onClick={() => {
                const pending = sharedConfirm;
                setSharedConfirm(null);
                if (pending) void persistPage(pending.status, true);
              }}
            >
              {sharedConfirm?.status === "published" ? "Update all pages and publish" : "Update all pages and save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Page settings dialog (title / description / category) */}
      <Dialog open={showSettingsDialog} onOpenChange={setShowSettingsDialog}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto w-[calc(100vw-1rem)] sm:w-full">
          <DialogHeader>
            <DialogTitle>Page settings</DialogTitle>
            <DialogDescription>
              The slug is generated from the title on first save and stays
              stable as you keep editing.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Title *</Label>
              <Input
                value={pageMeta.title}
                onChange={(e) => setPageMeta({ ...pageMeta, title: e.target.value })}
                placeholder="My new blog page"
                className="h-11 text-base lg:h-10 lg:text-sm"
                autoFocus={!pageMeta.title}
              />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={pageMeta.description}
                onChange={(e) =>
                  setPageMeta({ ...pageMeta, description: e.target.value })
                }
                placeholder="Short description used for SEO and previews"
                className="text-base lg:text-sm"
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label>Category</Label>
              <Input
                value={pageMeta.category}
                onChange={(e) =>
                  setPageMeta({ ...pageMeta, category: e.target.value })
                }
                placeholder="optional"
                className="h-11 text-base lg:h-10 lg:text-sm"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              className="h-11 lg:h-10"
              onClick={() => {
                setShowSettingsDialog(false);
                setPendingPublishAfterMeta(false);
              }}
            >
              Cancel
            </Button>
            <Button className="h-11 lg:h-10" onClick={handleConfirmMeta} disabled={isSaving}>
              {pendingPublishAfterMeta ? "Save & publish" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Save Template Dialog (local) */}
      <Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto w-[calc(100vw-1rem)] sm:w-full">
          <DialogHeader>
            <DialogTitle>Save as template</DialogTitle>
            <DialogDescription>
              Templates are saved in your browser only. Use Save / Publish to
              persist a real page.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Template Name *</Label>
              <Input
                value={saveForm.name}
                onChange={(e) => setSaveForm({ ...saveForm, name: e.target.value })}
                placeholder="My Awesome Template"
                className="h-11 text-base lg:h-10 lg:text-sm"
              />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={saveForm.description}
                onChange={(e) =>
                  setSaveForm({ ...saveForm, description: e.target.value })
                }
                placeholder="A brief description of this template..."
                rows={3}
              />
            </div>
            <div className="text-sm text-muted-foreground">
              This template will include {components.length} component
              {components.length !== 1 ? "s" : ""} and the "{selectedTheme}" theme.
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" className="h-11 lg:h-10" onClick={() => setShowSaveDialog(false)}>
              Cancel
            </Button>
            <Button className="h-11 lg:h-10" onClick={handleSaveTemplate}>Save Template</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Full-Screen Preview */}
      {showPreview && (
        <div className="fixed inset-0 z-[100] bg-background">
          <div className="sticky top-0 z-10 flex items-center justify-between px-3 sm:px-6 py-3 sm:py-4 border-b bg-background/95 backdrop-blur">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-3">
                <Eye className="h-5 w-5 text-primary" />
                <div>
                  <h2 className="font-semibold">Preview Mode</h2>
                  <p className="hidden sm:block text-xs text-muted-foreground">
                    Viewing your page as it will appear on the live site
                  </p>
                </div>
              </div>
              <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-md bg-muted/50 border">
                <Monitor className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-xs font-medium text-muted-foreground">Full Width</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowPreview(false)}
                className="gap-2 h-11 lg:h-9"
              >
                <X className="h-4 w-4" />
                Close
              </Button>
              <div className="text-xs text-muted-foreground hidden sm:block">
                Press <kbd className="px-1.5 py-0.5 rounded bg-muted border text-[10px] font-mono">ESC</kbd> to close
              </div>
            </div>
          </div>

          <div className="h-[calc(100dvh-73px)] overflow-y-auto overflow-x-hidden bg-muted/20">
            <div
              id="full-screen-preview"
              className="min-h-full max-w-[1920px] mx-auto"
              style={{
                backgroundColor: "hsl(var(--background))",
                color: "hsl(var(--foreground))",
              }}
            >
              {components.length === 0 ? (
                <div className="flex items-center justify-center h-full">
                  <div className="text-center p-8">
                    <Eye className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-50" />
                    <p className="text-lg text-muted-foreground mb-2">
                      No components to preview
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Add some components to see how your page will look
                    </p>
                  </div>
                </div>
              ) : (
                <div className="w-full">
                  {components
                    .filter(
                      (component) =>
                        !(component.props?.style as { hidden?: boolean } | undefined)?.hidden
                    )
                    .map((component) => (
                      <div key={component.id}>
                        <ComponentPreview
                          component={component}
                          isSelected={false}
                          dataContext={previewContext}
                        />
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default BlogBuilder;
