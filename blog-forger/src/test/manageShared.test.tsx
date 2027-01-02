import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderBuilder, sharedAuthor, text } from "./builderHarness";

vi.mock("@/components/layout/AdminLayout", () => ({
  AdminLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const open = async () => {
  const ui = await renderBuilder({
    content: [{ id: "a", type: "author-bio", order: 0, props: sharedAuthor.props, sharedId: sharedAuthor.id }, text("b", "B")],
    shared: [sharedAuthor],
  });
  const requests: string[] = [];
  const inner = globalThis.fetch;
  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    const { pathname } = new URL(input);
    if (init?.method === "DELETE" || (init?.method === "PUT" && pathname.includes("shared"))) {
      requests.push(`${init.method} ${pathname} ${init.body ?? ""}`);
    }
    return inner(input, init);
  });
  fireEvent.click(screen.getByRole("button", { name: "Add block" }));
  fireEvent.click(await screen.findByRole("button", { name: `Rename or delete ${sharedAuthor.name}` }));
  return { ui, requests };
};

describe("managing a shared block", () => {
  it("renames it", async () => {
    const { requests } = await open();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Team" } });
    fireEvent.click(screen.getByRole("button", { name: "Rename" }));
    await waitFor(() => expect(requests).toEqual([`PUT /api/shared-blocks/shared-author {"name":"Team"}`]));
  });

  it("deletes it after saying how many pages use it, leaving an independent block", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    const { ui, requests } = await open();
    fireEvent.click(screen.getByRole("button", { name: "Delete shared block" }));
    expect(confirm.mock.calls[0][0]).toContain("used on 1 page");
    await waitFor(() => expect(requests).toEqual(["DELETE /api/shared-blocks/shared-author "]));
    await screen.findByText("Shared block deleted");
    expect(ui.canvas().textContent).not.toContain("Shared - on");
    expect(screen.queryByText("Unsaved changes")).toBeNull();
    expect((await ui.save()).content[0].sharedId).toBeUndefined();
  });
});
