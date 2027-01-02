import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import BlogBuilder from "@/pages/BlogBuilder";
import { Toaster } from "@/components/ui/sonner";
import type { BlogComponent } from "@/components/blog-builder/types";

/** The real builder against a mocked API, as a phone sees it (no media query matches). */

export const text = (id: string, content: string, extra: Partial<BlogComponent> = {}): BlogComponent => ({
  id,
  type: "text-block",
  order: 0,
  props: { content },
  ...extra,
});

export const columns = (left: BlogComponent[], right: BlogComponent[] = [], id = "cols"): BlogComponent => ({
  id,
  type: "two-column-layout",
  order: 1,
  props: { leftWidth: 70, rightWidth: 30, gap: 40, reverseOnMobile: false, leftContent: left, rightContent: right },
});

export const sharedAuthor = {
  id: "shared-author",
  name: "Home author",
  type: "author-bio",
  props: { name: "Ann", bio: "Cooks" },
  pending: false,
  createdAt: "2027-01-01T00:00:00.000Z",
  updatedAt: "2027-01-01T00:00:00.000Z",
  pages: [{ id: "home", slug: "home", title: "Home", published: true }],
};

interface Options {
  content: BlogComponent[];
  shared?: unknown[];
  otherPages?: unknown[];
  /** Saving is not answered until this resolves. */
  hold?: Promise<void>;
}

/** The database stores JSON as jsonb, which does not keep the order of keys. */
const asStored = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map(asStored)
    : value && typeof value === "object"
      ? Object.fromEntries(
          Object.entries(value)
            .sort(([a], [b]) => a.length - b.length || a.localeCompare(b))
            .map(([k, v]) => [k, asStored(v)])
        )
      : value;

export const renderBuilder = async ({ content, shared = [], otherPages = [], hold }: Options) => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  Element.prototype.scrollIntoView = () => {};

  const saved: { content: BlogComponent[] }[] = [];
  const page = { id: "p1", slug: "recipes", title: "Recipes", status: "draft", content, sharedVersions: {} };
  const reply = (body: unknown) =>
    new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    const { pathname } = new URL(input);
    // A network is never instant: answers arrive after React has re-rendered.
    await new Promise((done) => setTimeout(done, 5));
    if (pathname === "/api/pages/p1") {
      if (init?.method !== "PUT") return reply(page);
      const body = JSON.parse(String(init.body));
      saved.push(body);
      await hold;
      page.content = asStored(body.content) as BlogComponent[];
      return reply({ draft: page, published: null });
    }
    if (pathname === "/api/pages") return reply({ pages: [page, ...otherPages], total: 1 });
    if (pathname === "/api/shared-blocks") return reply(shared);
    if (pathname === "/api/settings") return reply({ design: {}, designDraft: null });
    return reply([]);
  });

  const view = render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={["/blog-builder?id=p1"]}>
        <BlogBuilder />
        <Toaster />
      </MemoryRouter>
    </QueryClientProvider>
  );
  const canvas = () => view.container.querySelector<HTMLElement>("#blog-builder-canvas")!;
  await waitFor(() => {
    if (!canvas().querySelector("[data-block-id]")) throw new Error("page not loaded");
  });

  const block = (id: string) => canvas().querySelector<HTMLElement>(`[data-block-id="${id}"]`)!;
  return {
    ...view,
    /** The bodies of the save requests, and the page as the server holds it. */
    requests: saved,
    server: page,
    canvas,
    block,
    select: (id: string) => fireEvent.click(block(id).querySelector("[data-bf-id]")!),
    toolbar: () => within(canvas()).getByRole("toolbar"),
    press: (name: string) => fireEvent.click(within(within(canvas()).getByRole("toolbar")).getByRole("button", { name })),
    moveTo: async (label: string) => {
      const trigger = within(within(canvas()).getByRole("toolbar")).getByRole("button", { name: "Move to another column" });
      fireEvent.keyDown(trigger, { key: "Enter" });
      fireEvent.click(await screen.findByRole("menuitem", { name: label }));
    },
    /** Saves the draft and returns what was sent. */
    save: async () => {
      const before = saved.length;
      fireEvent.click(screen.getAllByRole("button", { name: /^Save/ }).at(-1)!);
      await waitFor(() => {
        if (saved.length === before) throw new Error("not saved");
      });
      return saved[saved.length - 1] as { content: BlogComponent[]; sharedUpdates?: unknown[] };
    },
  };
};

/** The ids in the saved tree, columns as nested arrays. */
export const shape = (list: BlogComponent[]): unknown[] =>
  list.map((c) =>
    c.type === "two-column-layout"
      ? { [c.id]: [shape(c.props.leftContent as BlogComponent[]), shape(c.props.rightContent as BlogComponent[])] }
      : c.id
  );
