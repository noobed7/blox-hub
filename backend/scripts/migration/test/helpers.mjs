export const TENANT = "11111111-2222-4333-8444-555555555555";
export const HOSTS = ["healthywithdeni.com", "www.healthywithdeni.com"];
export const PUBLIC = "https://cdn.example.test";

export const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 1)]);
export const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(32, 2),
]);

const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

/** In-memory implementation of both store interfaces; counts writes. */
export const makeFakeStore = ({ entries = [], categories = [], pages = [], comments = [], sharedBlocks = [], settings = [], collection } = {}) => {
  const replace = (list, column) => async (_t, id, oldV, newV) => {
    const row = s[list].find((x) => x.id === id);
    if (JSON.stringify(row[column]) !== JSON.stringify(oldV)) return false;
    s.writes++;
    row[column] = clone(newV);
    return true;
  };
  const s = {
    writes: 0,
    media: new Map(),
    entries: clone(entries),
    categories: clone(categories),
    pages: clone(pages),
    comments: clone(comments),
    sharedBlocks: clone(sharedBlocks),
    settings: clone(settings),
    collection: collection ?? { id: "col1", singleTemplatePageId: "page-single" },
    findCollection: async () => s.collection,
    listEntries: async () => clone(s.entries),
    listEntryRefs: async () => s.entries.map((e) => ({ id: e.id, slug: e.slug })),
    listCategories: async () => clone(s.categories),
    listPages: async () => clone(s.pages),
    findMedia: async (_t, key) => s.media.get(key) ?? null,
    insertMedia: async (m) => {
      s.writes++;
      if (!s.media.has(m.objectKey)) s.media.set(m.objectKey, m);
    },
    listCollections: async () => [s.collection],
    listSharedBlocks: async () => clone(s.sharedBlocks),
    listSettings: async () => clone(s.settings),
    updateEntryData: replace("entries", "data"),
    updatePageContent: replace("pages", "content"),
    updateSharedBlockProps: replace("sharedBlocks", "props"),
    updateCategoryImage: replace("categories", "image"),
    updateCategoryDescription: replace("categories", "description"),
    updateSiteIcon: replace("settings", "siteIcon"),
    updateDesign: replace("settings", "design"),
    updateSharedBlockDraft: replace("sharedBlocks", "draftProps"),
    updateDesignDraft: replace("settings", "designDraft"),
    listComments: async (_t, entryId) => clone(s.comments.filter((c) => c.entryId === entryId)),
    setCommentWebsite: async (_t, id, website) => {
      const c = s.comments.find((x) => x.id === id);
      if (c && !c.website) {
        s.writes++;
        c.website = website;
      }
    },
    insertComment: async (c) => {
      s.writes++;
      const row = { id: `c${s.comments.length + 1}`, ...c };
      s.comments.push(row);
      return row.id;
    },
    transaction: async (fn) => fn(s),
  };
  return s;
};

export const makeFakeStorage = () => {
  const st = {
    objects: new Map(),
    puts: 0,
    head: async (k) =>
      st.objects.has(k)
        ? { exists: true, size: st.objects.get(k).body.length, contentType: st.objects.get(k).contentType }
        : { exists: false, size: 0, contentType: "" },
    put: async (k, body, contentType) => {
      st.puts++;
      st.objects.set(k, { body, contentType });
    },
  };
  return st;
};

/** Fake fetch from a route table: url -> {status, headers, body} | function. */
export const makeFetch = (routes) => {
  const calls = [];
  const f = async (url) => {
    calls.push(url);
    const r = routes[url];
    if (!r) return new Response("nf", { status: 404 });
    const spec = typeof r === "function" ? r() : r;
    return new Response(spec.body ?? null, { status: spec.status ?? 200, headers: spec.headers ?? {} });
  };
  f.calls = calls;
  return f;
};
