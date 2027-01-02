import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import BlogBuilder from "@/pages/BlogBuilder";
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
}

export const renderBuilder = async ({ content, shared = [], otherPages = [] }: Options) => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  Element.prototype.scrollIntoView = () => {};

  const saved: { content: BlogComponent[] }[] = [];
  const page = { id: "p1", slug: "recipes", title: "Recipes", status: "draft", content, sharedVersions: {} };
  const reply = (body: unknown) =>
    new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    const { pathname } = new URL(input);
    if (pathname === "/api/pages/p1") {
      if (init?.method !== "PUT") return reply(page);
      const body = JSON.parse(String(init.body));
      saved.push(body);
      page.content = body.content;
      return reply({ draft: { ...page, content: body.content }, published: null });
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
