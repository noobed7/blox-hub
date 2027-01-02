import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  CollisionDetection,
  pointerWithin,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { AdminLayout } from "@/components/layout/AdminLayout";
import { ComponentPalette, getComponentMeta, type PaletteDragData } from "@/components/blog-builder/ComponentPalette";
import {
  SharedInfoContext,
  findInTree,
  mapTree,
  walkTree,
  pageCountFor,
  pagesLabel,
  sharedInstances,
  stableStringify,
  stripShared,
  type SharedInfo,
} from "@/components/blog-builder/sharedBlocks";
import {
  ZONE_NAMES,
  canGoIn,
  dropSpot,
  insertBlock,
  locate,
  moveBlock,
  cloneBlocks,
  removeBlock,
  replaceBlock,
  restoreBlock,
  samePlace,
  type DropSpot,
  type Place,
} from "@/components/blog-builder/tree";
import { CopyBlocksDialog } from "@/components/blog-builder/CopyBlocksDialog";
import { ManageSharedDialog } from "@/components/blog-builder/ManageSharedDialog";
import { BuilderCanvas } from "@/components/blog-builder/BuilderCanvas";
import { PropertyPanel } from "@/components/blog-builder/PropertyPanel";
import { TemplateSelector } from "@/components/blog-builder/TemplateSelector";
import { collectStyledBlocks, compileStyles, pageStyle, type Design } from "@style";
import { useSettings, SETTINGS_QUERY_KEYS } from "@/hooks/useSettings";
import { PendingBanner, PendingList, type PendingItems } from "@/components/blog-builder/PendingChanges";
import { ComponentPreview } from "@/components/blog-builder/ComponentPreview";
import { BlogComponent, ComponentType } from "@/components/blog-builder/types";
import { makeDefaultProps, getBinding, isLeftOut } from "@/components/blog-builder/schema";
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
import { useUnsavedGuard } from "@/hooks/useUnsavedGuard";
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
  Palette,
} from "lucide-react";
import { toast } from "sonner";
import { useCreateTemplate, useTemplates, useUpdateTemplate } from "@/hooks/useTemplates";
import { ApiError } from "@/lib/api";
import {
  useCreatePage,
  usePage,
  useUpdatePage,
} from "@/hooks/usePages";
import { useAllPages, PAGES_QUERY_KEYS } from "@/hooks/usePages";
import { useCreateSharedBlock, useSharedBlocks, SHARED_BLOCKS_QUERY_KEY } from "@/hooks/useSharedBlocks";
import { sharedBlocksApi, settingsApi } from "@/lib/api";
import type { SharedBlockRecord, SharedUpdate, PageRecord, PageStatus, UpdatePageInput } from "@/lib/api/types";
import { useQueryClient } from "@tanstack/react-query";
import { useCollectionsList } from "@/hooks/useCollections";
import { useCollectionsData } from "@/hooks/useCollectionsData";
import { useEntriesList } from "@/hooks/useEntries";
import { useCategoriesList } from "@/hooks/useCategories";
import { categoryOptionLabel, nestCategories } from "@/lib/categories";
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

/** For telling whether anything is unsaved. The database does not keep the order of keys. */
const snapshotOf = (components: BlogComponent[], meta: PageMeta) =>
  stableStringify({ components, meta });

const BlogBuilder = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const pageIdFromUrl = searchParams.get("id");

  const [components, setComponents] = useState<BlogComponent[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Column chosen with its "Add block here" button; the next added block goes there.
  const [addTarget, setAddTarget] = useState<Place>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeDrag, setActiveDrag] = useState<{
    label: string;
    icon: React.ReactNode;
  } | null>(null);
  // The blog-wide look. Edits made here (all blocks of a type, whole blog) are
  // kept as a draft and saved with the page.
  const blogSettings = useSettings().data;
  // What the builder shows: changes saved as a draft, else the live design.
  const savedDesign = useMemo<Design>(
    () => blogSettings?.designDraft ?? blogSettings?.design ?? {},
    [blogSettings]
  );
  // An unsaved design change, with the design it was made on (to detect edits from elsewhere).
  const [designEdit, setDesignEdit] = useState<{ design: Design; base: Design } | null>(null);
  const design = designEdit?.design ?? savedDesign;
  const setDesign = (next: Design) => setDesignEdit((prev) => ({ design: next, base: prev?.base ?? savedDesign }));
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
  // "Make shared" name prompt, and the "publishing also changes other pages" confirmation.
  const [shareTarget, setShareTarget] = useState<{ id: string; name: string } | null>(null);
  // The shared block being renamed or deleted, and those deleted while here.
  const [managedShared, setManagedShared] = useState<string | null>(null);
  const deletedShared = useRef(new Set<string>());
  const [publishConfirm, setPublishConfirm] = useState<{
    items: PendingItems;
    seen: NonNullable<UpdatePageInput["publishPending"]>;
  } | null>(null);
  // What each linked block looked like when it was loaded/last saved. Used to tell
  // whether the user really changed it (stale copies must never overwrite newer versions).
  const sharedBase = useRef<Record<string, { updatedAt: string; propsJson: string }>>({});

  // Serialized "last saved/loaded" state, used for unsaved-changes protection.
  const [savedSnapshot, setSavedSnapshot] = useState(() => snapshotOf([], EMPTY_META));
  // The page as it is on screen now, for code that runs after waiting on the server.
  const onScreen = useRef("");
  onScreen.current = snapshotOf(components, pageMeta);
  const loadedPageId = useRef<string | null>(null);
  /** Counts the pages opened here, so that a late Undo knows it is out of date. */
  const pageSession = useRef(0);

  // Where the dragged block would land. The drop uses exactly what the marker shows.
  const spotRef = useRef<DropSpot | null>(null);
  const [dropAt, setDropAt] = useState<DropSpot | null>(null);
  const showDropSpot = () => {
    const next = spotRef.current;
    setDropAt((prev) =>
      prev && next && samePlace(prev.place, next.place) && prev.beforeId === next.beforeId && prev.afterId === next.afterId
        ? prev
        : next
    );
  };

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    })
  );

  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);
  const [mobilePropsOpen, setMobilePropsOpen] = useState(false);
  // Whether style edits apply to every screen or to computers only. The canvas
  // shows computer values on a wide window, or while they are being edited.
  const isWideViewport = useMediaQuery("(min-width: 768px)");
  const [editScreen, setEditScreen] = useState<"base" | "wide">("base");
  const screen = isWideViewport || editScreen === "wide" ? "wide" : "phone";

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
          c.type === "recipe-grid"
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
      hasEntry: templateRole === "single",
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
      categories: nestCategories(previewCategories).map((c) => ({ slug: c.slug, name: categoryOptionLabel(c) })),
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

  // Blocks that name no collection list the template's own, else the first one,
  // as on the public site. Blocks may name further collections.
  const defaultCollection = templateCollection ?? collectionsQuery.data?.[0];
  const listedCollections = useMemo(
    () =>
      (collectionsQuery.data ?? []).filter(
        (c) => c.id === defaultCollection?.id || referencedCollectionSlugs.has(c.slug)
      ),
    [collectionsQuery.data, defaultCollection, referencedCollectionSlugs]
  );
  const listedData = useCollectionsData(listedCollections);

  // Prefer a live context built from real data; fall back to synthetic sample
  // data only when a templated collection has no entries yet.
  const previewContext = useMemo(() => {
    const primary = listedData.find((d) => d.collection.id === defaultCollection?.id);
    if (!primary) return undefined;
    const live = buildLivePreviewContext({
      ...primary,
      others: listedData.filter((d) => d !== primary),
      components,
      selectedEntry,
      implicit: templateRole === "archive",
      pageCategory: templateRole === "archive" ? previewCategorySlug || null : null,
    });
    const context =
      templateCollection && primary.entries.length === 0
        ? { ...buildSampleContext(templateCollection), results: live.results }
        : live;
    return {
      ...context,
      authorName: blogSettings?.authorName?.trim() || blogSettings?.siteTitle?.trim() || "",
    };
  }, [
    listedData,
    defaultCollection,
    templateCollection,
    templateRole,
    components,
    selectedEntry,
    previewCategorySlug,
    blogSettings,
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

  /** Shows the page as the server has it; nothing is unsaved afterwards. */
  const showServerPage = (page: PageRecord) => {
    const content = page.content ?? [];
    const meta = {
      title: page.title ?? "",
      description: page.description ?? "",
      category: page.category ?? "",
    };
    // The server already resolved linked blocks to their current shared version.
    rememberSharedBase(content, page.sharedVersions ?? {});
    // A first save gives the page its id; it is still the same page.
    if (loadedPageId.current && loadedPageId.current !== page.id) pageSession.current++;
    loadedPageId.current = page.id;
    setComponents(content);
    setPageMeta(meta);
    setSavedSnapshot(snapshotOf(content, meta));
  };

  useEffect(() => {
    const page = pageQuery.data;
    if (!page) return;
    // The same page fetched again (after a save, or coming back to the tab)
    // never replaces changes that are not saved yet.
    if (loadedPageId.current === page.id && onScreen.current !== savedSnapshot) return;
    showServerPage(page);
    setShowTemplates(false);
    // Only a new answer from the server is of interest, not later edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
      designEdit !== null || snapshotOf(components, pageMeta) !== savedSnapshot,
    [components, pageMeta, designEdit, savedSnapshot]
  );
  const pagesQuery = useAllPages();
  const publishedPages = useMemo(
    () => new Set((pagesQuery.data?.pages ?? []).filter((p) => p.status === "published").map((p) => p.slug)).size,
    [pagesQuery.data]
  );

  /** Blog-wide changes, unsaved or saved as a draft, that publishing this page applies. */
  const pendingItems = (library: SharedBlockRecord[]): PendingItems => {
    const changed = new Set(changedShared().map((u) => u.id));
    return {
      design: designEdit !== null || blogSettings?.designDraft ? { publishedPages } : null,
      blocks: [...sharedInstances(components).keys()].flatMap((id) => {
        const b = library.find((x) => x.id === id);
        if (!changed.has(id) && !b?.pending) return [];
        return [{
          id,
          name: b?.name ?? "Shared block",
          pages: (b?.pages ?? []).filter((p) => p.id !== currentPageId && p.slug !== currentSlug),
        }];
      }),
    };
  };

  const refreshPending = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: SETTINGS_QUERY_KEYS.all }),
      qc.invalidateQueries({ queryKey: SHARED_BLOCKS_QUERY_KEY }),
    ]);

  const handleDiscardPending = async () => {
    const items = pendingItems(sharedQuery.data ?? []);
    if (!confirm("Discard the changes that are not live yet? This applies to every page that uses them.")) return;
    try {
      if (items.design) await settingsApi.discardDesignDraft();
      for (const b of items.blocks) await sharedBlocksApi.discardDraft(b.id);
      toast.success("Discarded. The builder now shows what is live.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not discard the changes");
    }
    await Promise.all([refreshPending(), qc.invalidateQueries({ queryKey: PAGES_QUERY_KEYS.all })]);
  };

  // Reload, in-app links and the phone's Back button ask before losing edits.
  const { leave, release } = useUnsavedGuard(isDirty);

  // Close the properties drawer when nothing is selected any more.
  useEffect(() => {
    if (!selectedId) setMobilePropsOpen(false);
  }, [selectedId]);

  // Bring the block being edited into the part of the screen above the panel.
  useEffect(() => {
    if (!mobilePropsOpen || !selectedId) return;
    // The wrapper includes the "Shared" badge above the block; nested blocks have no wrapper of their own.
    const block =
      document.querySelector<HTMLElement>(`#blog-builder-canvas [data-block-id="${selectedId}"]`) ??
      document.querySelector<HTMLElement>(`#blog-builder-canvas [data-bf-id="${selectedId}"]`);
    if (!block) return;
    block.style.scrollMarginTop = "5rem";
    block.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [mobilePropsOpen, selectedId]);

  // Prefer a specific drop target (an item or a column zone) over the generic
  // "canvas" container, so a new component lands where the pointer is instead
  // of always falling back to the end of the list.
  const collisionDetection: CollisionDetection = (args) => {
    const data = args.active.data.current;
    const activeId = String(args.active.id);
    const type = data?.isNew ? (data.type as ComponentType) : findInTree(components, activeId)?.type;
    // Only places the pointer is in, and that may hold this block.
    const collisions = pointerWithin({
      ...args,
      droppableContainers: args.droppableContainers.filter((d) => canGoIn(type, d.data.current?.place ?? null)),
    });
    // Several targets nest under the pointer; the smallest is the one meant.
    const area = (id: string | number) => {
      const r = args.droppableRects.get(id);
      return r ? r.width * r.height : Infinity;
    };
    collisions.sort((a, b) => area(a.id) - area(b.id));
    const over = collisions[0];
    const place = over && (args.droppableContainers.find((d) => d.id === over.id)?.data.current?.place as Place);
    spotRef.current =
      over && args.pointerCoordinates
        ? dropSpot(components, place ?? null, activeId, args.pointerCoordinates.y, (id) => args.droppableRects.get(id))
        : null;
    return collisions;
  };

  const newId = (type: string) =>
    `${type}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const makeComponent = (type: ComponentType): BlogComponent => ({
    id: newId(type),
    type,
    props: makeDefaultProps(type),
    order: 0,
  });

  // Deep copy with fresh ids (including blocks nested in column layouts).
  const cloneWithNewIds = (c: BlogComponent): BlogComponent => cloneBlocks([c], newId)[0];

  /** Blocks of a deleted shared block are ordinary blocks now. */
  const unlinkDeleted = (tree: BlogComponent[]) =>
    mapTree(tree, (c) => (c.sharedId && deletedShared.current.has(c.sharedId) ? stripShared(c) : c));

  // The server has already given the saved pages their own copy; do the same here.
  const handleSharedDeleted = (id: string) => {
    deletedShared.current.add(id);
    delete sharedBase.current[id];
    setComponents(unlinkDeleted);
    setSavedSnapshot((saved) => {
      const { components: list, meta } = JSON.parse(saved);
      return snapshotOf(unlinkDeleted(list), meta);
    });
  };

  /** An undo from before another page was opened must not touch that page. */
  const undoFor = (change: (tree: BlogComponent[]) => BlogComponent[]) => {
    const opened = pageSession.current;
    return {
      label: "Undo",
      onClick: () => {
        if (opened === pageSession.current) setComponents((tree) => unlinkDeleted(change(tree)));
      },
    };
  };

  const scrollToBlock = (id: string) => {
    window.setTimeout(() => {
      document
        .querySelector(`[data-block-id="${id}"]`)
        ?.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 120);
  };

  /**
   * Where a tapped or copied block goes: the chosen column, else right after the
   * selected block (in the same column), else the end of the page.
   */
  const placeFor = (type: ComponentType): { place: Place; index?: number } => {
    if (addTarget && findInTree(components, addTarget.parentId) && canGoIn(type, addTarget)) {
      return { place: addTarget };
    }
    const selected = selectedId ? locate(components, selectedId) : null;
    if (!selected) return { place: null };
    if (canGoIn(type, selected.place)) return { place: selected.place, index: selected.index + 1 };
    const top = components.findIndex((c) => findInTree([c], selected.block.id));
    return { place: null, index: top + 1 };
  };

  // Tap/click in the palette.
  const handleAddComponent = (type: ComponentType) => {
    const nc = makeComponent(type);
    const { place, index } = placeFor(type);
    setComponents((prev) => insertBlock(prev, nc, place, index));
    finishAdd(nc.id);
    toast.success(`${getComponentMeta(type)?.label ?? "Block"} added`);
  };

  const finishAdd = (id: string) => {
    setSelectedId(id);
    setAddTarget(null);
    setMobilePaletteOpen(false);
    scrollToBlock(id);
  };

  const handleAddTo = (place: NonNullable<Place>) => {
    setSelectedId(null);
    setAddTarget(place);
    if (!isDesktop) setMobilePaletteOpen(true);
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
      // An instance already on the page may carry edits that are not saved yet.
      const onPage = sharedInstances(components).get(entry.id);
      return { ...c, type: entry.type, props: JSON.parse(JSON.stringify((onPage ?? entry).props)) };
    })[0];
  };

  // Copy a styled block from another page or template.
  const handleCopyBlock = (
    source: BlogComponent,
    { replace, linked }: { replace: boolean; linked: boolean }
  ) => {
    const linkedCopy = linked
      ? linkToLibrary(cloneWithNewIds(source))
      : mapTree([cloneWithNewIds(source)], stripShared)[0];
    // A pagination link to a list that isn't on this page falls back to automatic.
    const [copy] = mapTree([linkedCopy], (c) => {
      const binding = c.props.binding as { query?: { target?: string } } | undefined;
      const target = binding?.query?.target;
      if (!target || findInTree([linkedCopy], target) || findInTree(components, target)) return c;
      return { ...c, props: { ...c.props, binding: { ...binding, query: { ...binding.query, target: undefined } } } };
    });
    let existing: BlogComponent | undefined;
    if (replace) walkTree(components, (c) => { if (!existing && c.type === copy.type) existing = c; });
    // Headers belong at the top, footers at the bottom, unless a column was chosen.
    const { place, index } =
      !addTarget && copy.type === "header" ? { place: null, index: 0 }
      : !addTarget && copy.type === "footer" ? { place: null, index: undefined }
      : placeFor(copy.type);
    const replaced = existing;
    setComponents((prev) =>
      replaced ? replaceBlock(prev, replaced.id, copy)
      : insertBlock(prev, copy, place, index)
    );
    finishAdd(copy.id);
    toast.success(
      copy.sharedId
        ? `${replace ? "Block replaced" : "Block added"} - linked to shared block`
        : replace ? "Block replaced" : "Block copied",
      {
        duration: 8000,
        action: undoFor((tree) =>
          replaced ? replaceBlock(tree, copy.id, replaced) : removeBlock(tree, copy.id)
        ),
      }
    );
  };

  const handleMoveComponent = (id: string, dir: -1 | 1) => {
    const at = locate(components, id);
    if (!at || at.index + dir < 0) return;
    setComponents((prev) => moveBlock(prev, id, at.place, at.index + dir));
    scrollToBlock(id);
  };

  const handleMoveTo = (id: string, place: Place, index?: number) => {
    setComponents((prev) => moveBlock(prev, id, place, index));
    setSelectedId(id);
    scrollToBlock(id);
  };

  const handleDuplicateComponent = (id: string) => {
    const at = locate(components, id);
    if (!at) return;
    const copy = cloneWithNewIds(at.block);
    setComponents((prev) => insertBlock(prev, copy, at.place, at.index + 1));
    setSelectedId(copy.id);
    scrollToBlock(copy.id);
    toast.success("Block duplicated");
  };

  const handleDragStart = (event: DragStartEvent) => {
    spotRef.current = null;
    const data = event.active.data.current as PaletteDragData | undefined;
    if (data?.isNew) {
      const meta = getComponentMeta(data.type);
      setActiveDrag({
        label: (data.shared && sharedInfoFor(data.shared.sharedId!)?.name) || meta?.label || "Component",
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

  const handleDragCancel = () => {
    setActiveDrag(null);
    setDropAt(null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveDrag(null);
    setDropAt(null);
    const spot = spotRef.current;
    if (!over || !spot) return;

    const activeData = active.data.current;
    if (activeData?.isNew) {
      const { type, shared } = activeData as PaletteDragData;
      const added = shared ? linkToLibrary(cloneWithNewIds(shared)) : makeComponent(type);
      setComponents((prev) => insertBlock(prev, added, spot.place, spot.index));
      finishAdd(added.id);
      return;
    }
    setComponents((prev) => moveBlock(prev, String(active.id), spot.place, spot.index));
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

  const handleDeleteComponent = (id: string) => {
    const at = locate(components, id);
    if (!at) return;
    toast("Block deleted", {
      duration: 8000,
      action: undoFor((tree) => restoreBlock(tree, at)),
    });
    const next = removeBlock(components, id);
    setComponents(next);
    // Deleting columns also removes whatever was selected inside them.
    if (selectedId && !findInTree(next, selectedId)) setSelectedId(null);
  };

  useEffect(() => {
    if (!showPreview) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowPreview(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showPreview]);

  const handleSelectTemplate = (templateComponents: BlogComponent[], templateId?: string) => {
    if (
      components.length > 0 &&
      !confirm("Replace the current page content with this template?")
    ) {
      return;
    }
    pageSession.current++;
    setSelectedId(null);
    setAddTarget(null);
    // Templates may contain links to shared blocks.
    setComponents(templateComponents.map((c) => linkToLibrary(c)));
    setCurrentTemplateId(templateId || null);
    setShowTemplates(false);
  };

  // ----- Save / Publish to backend -------------------------------------------------

  const persistPage = async (
    status: PageStatus,
    /** Set once the user confirmed: the unpublished changes they were shown. */
    confirmed?: NonNullable<UpdatePageInput["publishPending"]>
  ) => {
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

    // Publishing also applies pending design and shared block changes, so what
    // else it reaches must be shown and confirmed before anything is sent.
    const updates = changedShared();
    const onPage = [...sharedInstances(components).keys()];
    // Taken now: the server refuses if these are no longer the pending values.
    const seen = confirmed ?? {
      ...(blogSettings ? { design: savedDesign } : {}),
      shared: Object.fromEntries(
        onPage.flatMap((id) => (sharedBase.current[id] ? [[id, sharedBase.current[id].updatedAt]] : []))
      ),
    };
    if (status === "published" && !confirmed) {
      try {
        const library = onPage.length
          ? await qc.fetchQuery({
              queryKey: SHARED_BLOCKS_QUERY_KEY,
              queryFn: () => sharedBlocksApi.list(),
              staleTime: 0,
            })
          : [];
        const found = pendingItems(library);
        const items = { ...found, blocks: found.blocks.filter((b) => b.pages.length > 0) };
        if (items.design || items.blocks.length > 0) {
          setPublishConfirm({ items, seen });
          return;
        }
      } catch {
        toast.error("Could not check which pages use your shared blocks. Nothing was saved.");
        return;
      }
    }

    const payload = {
      ...(updates.length > 0 ? { sharedUpdates: updates } : {}),
      ...(designEdit ? { designUpdate: designEdit } : {}),
      ...(status === "published" ? { publishPending: seen } : {}),
      title: pageMeta.title.trim(),
      description: pageMeta.description.trim() || undefined,
      // "" (not undefined) on update so a cleared category is actually cleared.
      category: currentPageId ? pageMeta.category.trim() : pageMeta.category.trim() || undefined,
      content: components,
      status,
    };

    const sentSnapshot = snapshotOf(components, pageMeta);
    const sentDesign = designEdit;

    try {
      const result = currentPageId
        ? await updatePage.mutateAsync({ id: currentPageId, input: payload })
        : await createPage.mutateAsync(payload);
      toast.success(
        currentPageId
          ? status === "published" ? "Page published" : "Draft saved. Your site is unchanged until you publish."
          : status === "published" ? "Page created and published" : "Draft created"
      );
      if (onScreen.current === sentSnapshot) {
        showServerPage(result.draft);
      } else {
        // Edited while saving: keep those edits, which are still unsaved.
        rememberSharedBase(result.draft.content ?? [], result.draft.sharedVersions ?? {});
        loadedPageId.current = result.draft.id;
        setSavedSnapshot(sentSnapshot);
      }
      await refreshPending();
      // A design change made while saving stays, now on top of what was saved.
      setDesignEdit((now) =>
        now === sentDesign || !now ? null : { design: now.design, base: sentDesign?.design ?? now.base }
      );
      // Keep editing the draft id (stable across saves). Only a new page needs
      // its address changed.
      if (result.draft.id !== pageIdFromUrl) {
        await release();
        setCurrentPageId(result.draft.id);
        setSearchParams({ id: result.draft.id }, { replace: true });
      }
    } catch (err) {
      const message =
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "Failed to save page";
      toast.error(message);
      // After a conflict, show what is pending now.
      void refreshPending();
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

  // ----- Save as template ----------------------------------------------------------

  const templatesQuery = useTemplates();
  const createTemplate = useCreateTemplate();
  const updateTemplate = useUpdateTemplate();

  const handleSaveAsTemplate = () => {
    if (components.length === 0) {
      toast.error("Add some components before saving a template");
      return;
    }
    const existing = templatesQuery.data?.find((t) => t.id === currentTemplateId);
    if (existing) {
      updateTemplate.mutate(
        { id: existing.id, components },
        {
          onSuccess: () => toast.success(`Template "${existing.name}" updated`),
          onError: (err) => toast.error(err.message),
        }
      );
      return;
    }
    setSaveForm({ name: "", description: "" });
    setShowSaveDialog(true);
  };

  const handleSaveTemplate = async () => {
    if (!saveForm.name.trim()) {
      toast.error("Please enter a template name");
      return;
    }
    try {
      const saved = await createTemplate.mutateAsync({
        name: saveForm.name.trim(),
        description: saveForm.description.trim() || undefined,
        components,
      });
      setCurrentTemplateId(saved.id);
      setShowSaveDialog(false);
      toast.success(`Template "${saved.name}" saved`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the template");
    }
  };

  const handleNewPage = () => leave(() => {
    pageSession.current++;
    setComponents([]);
    setSelectedId(null);
    setAddTarget(null);
    setCurrentPageId(null);
    setCurrentTemplateId(null);
    setDesignEdit(null);
    setPageMeta(EMPTY_META);
    setSavedSnapshot(snapshotOf([], EMPTY_META));
    loadedPageId.current = null;
    navigate("/blog-builder", { replace: true });
    setShowTemplates(true);
  });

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
      {addTarget && (
        <div role="status" className="space-y-2 border-b border-border bg-primary/10 p-3 text-sm">
          <p className="font-medium">Adding to the {ZONE_NAMES[addTarget.zone]}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              className="h-11 lg:h-9"
              onClick={() => {
                setMobilePaletteOpen(false);
                setShowCopy(true);
              }}
            >
              <Copy className="h-4 w-4 mr-2" /> Copy from a page
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-11 lg:h-9"
              onClick={() => {
                setAddTarget(null);
                setMobilePaletteOpen(false);
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
      <ScrollArea className="flex-1 min-h-0">
        <div className="p-3">
          <ComponentPalette
            searchQuery={searchQuery}
            onAdd={handleAddComponent}
            onAddShared={(b) => handleCopyBlock(b, { replace: false, linked: true })}
          onManageShared={(id) => {
            setMobilePaletteOpen(false);
            setManagedShared(id);
          }}
          />
        </div>
      </ScrollArea>
    </div>
  );

  const propertyContent = (
    <PropertyPanel
      component={selectedComponent}
      onUpdate={handleUpdateComponent}
      onDelete={handleDeleteComponent}
      bindingContext={panelBindingContext}
      onDone={() => setMobilePropsOpen(false)}
      styling={{ design, onDesignChange: setDesign, screen: editScreen, onScreenChange: setEditScreen }}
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
      onManageShared={() => selectedComponent?.sharedId && setManagedShared(selectedComponent.sharedId)}
    />
  );

  const canvasBody = (
    <div
      id="blog-builder-canvas"
      className="mx-auto transition-colors duration-300"
      style={pageStyle(design)}
    >
      <style>{compileStyles(design, collectStyledBlocks(components), screen)}</style>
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
          onSelect={(id) => {
            setSelectedId(id);
            setAddTarget(null);
          }}
          onDelete={handleDeleteComponent}
          onMove={handleMoveComponent}
          onMoveTo={handleMoveTo}
          onAddTo={handleAddTo}
          addTarget={addTarget}
          dropAt={dropAt}
          onDuplicate={handleDuplicateComponent}
          onEdit={(id) => {
            setSelectedId(id);
            setMobilePropsOpen(true);
          }}
          dataContext={previewContext}
          editing={mobilePropsOpen}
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
        onDragMove={showDropSpot}
        onDragOver={showDropSpot}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <div className={`flex gap-4 lg:pb-0 lg:h-[calc(100vh-140px)] ${mobilePropsOpen && selectedId ? "pb-[60dvh]" : "pb-20"}`}>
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
                <Button
                  variant="outline"
                  size="sm"
                  className="h-11 lg:h-9"
                  onClick={() => {
                    // On a phone a column chosen earlier is no longer on screen.
                    if (!isDesktop) setAddTarget(null);
                    setShowCopy(true);
                  }}
                >
                  <Copy className="h-4 w-4 mr-2" /> Copy block
                </Button>
                <CopyBlocksDialog
                  open={showCopy}
                  onOpenChange={(open) => {
                    setShowCopy(open);
                    if (!open && !isDesktop) setAddTarget(null);
                  }}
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
                    <DropdownMenuItem
                      className="min-h-11 lg:min-h-0"
                      onSelect={() => void leave(() => navigate("/design"))}
                    >
                      <Palette className="h-4 w-4 mr-2" />
                      Blog design (colours, fonts)
                    </DropdownMenuItem>
                    <DropdownMenuItem className="min-h-11 lg:min-h-0" onSelect={handleSaveAsTemplate}>
                      <FileText className="h-4 w-4 mr-2" />
                      Save as template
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

            <PendingBanner
              items={pendingItems(sharedQuery.data ?? [])}
              onDiscard={handleDiscardPending}
              discardDisabled={isDirty}
            />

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
                    . You are editing its template; visitors see it once you publish.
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
                          {nestCategories(previewCategories).map((c) => (
                            <SelectItem key={c.id} value={c.slug}>
                              {categoryOptionLabel(c)}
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
            <Sheet
              open={mobilePaletteOpen}
              onOpenChange={(open) => {
                setMobilePaletteOpen(open);
                if (!open) setAddTarget(null);
              }}
            >
              <SheetContent side="left" className="w-[88vw] max-w-sm p-0 flex flex-col h-[100dvh]">
                <SheetHeader className="p-3 pr-12 border-b border-border text-left">
                  <SheetTitle>Tap a block to add it</SheetTitle>
                </SheetHeader>
                <div className="flex-1 min-h-0">{paletteContent}</div>
              </SheetContent>
            </Sheet>

            {/* A bottom panel rather than a drawer, so the block stays visible while it is edited. */}
            {mobilePropsOpen && selectedComponent && (
              <div
                role="dialog"
                aria-label="Edit block"
                className="fixed inset-x-0 bottom-0 z-50 flex h-[55dvh] flex-col overflow-hidden rounded-t-xl border-t-2 border-border bg-card shadow-2xl"
              >
                {propertyContent}
              </div>
            )}

            {/* Always-reachable action bar */}
            <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 border-t border-border bg-background/95 backdrop-blur p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
              <Button
                className="h-11 px-3"
                onClick={() => {
                  setAddTarget(null);
                  setMobilePaletteOpen(true);
                }}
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

      <ManageSharedDialog
        block={(managedShared && sharedById.get(managedShared)) || null}
        onClose={() => setManagedShared(null)}
        onDeleted={handleSharedDeleted}
      />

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

      {/* Publishing reaches beyond this page: list what and confirm */}
      <Dialog open={Boolean(publishConfirm)} onOpenChange={(o) => !o && setPublishConfirm(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto w-[calc(100vw-1rem)] sm:w-full border-2 border-violet-500">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Link2 className="h-5 w-5 text-violet-600" /> Publishing changes other pages too
            </DialogTitle>
            <DialogDescription>
              These changes are not live yet. Publishing applies them everywhere they are used.
              Save a draft instead to keep them private.
            </DialogDescription>
          </DialogHeader>
          {publishConfirm && <PendingList items={publishConfirm.items} />}
          <DialogFooter className="gap-2">
            <Button variant="outline" className="h-11 lg:h-10" onClick={() => setPublishConfirm(null)}>
              Cancel
            </Button>
            <Button
              className="h-11 lg:h-10 bg-violet-600 text-white hover:bg-violet-700"
              onClick={() => {
                const pending = publishConfirm;
                setPublishConfirm(null);
                if (pending) void persistPage("published", pending.seen);
              }}
            >
              Publish everything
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

      {/* Save Template Dialog */}
      <Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto w-[calc(100vw-1rem)] sm:w-full">
          <DialogHeader>
            <DialogTitle>Save as template</DialogTitle>
            <DialogDescription>
              A template is a starting point for new pages. Saving one does not
              change or publish any page.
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
              {components.length !== 1 ? "s" : ""}.
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" className="h-11 lg:h-10" onClick={() => setShowSaveDialog(false)}>
              Cancel
            </Button>
            <Button className="h-11 lg:h-10" onClick={handleSaveTemplate} disabled={createTemplate.isPending}>Save Template</Button>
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
              style={pageStyle(design)}
            >
              <style>{compileStyles(design, collectStyledBlocks(components))}</style>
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
                    .filter((component) => !isLeftOut(component.props, previewContext))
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
