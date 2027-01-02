import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QuickActions } from "@/components/dashboard/QuickActions";
import type { QuickAction } from "@/lib/api/quickActions";

let saved: QuickAction[] | null = null;
const mutateAsync = vi.fn().mockResolvedValue({});

vi.mock("@/hooks/useQuickActions", () => ({
  useQuickActions: () => ({ data: { actions: saved }, isLoading: false, isError: false }),
  useSaveQuickActions: () => ({ mutateAsync, isPending: false }),
}));
vi.mock("@/hooks/useCollections", () => ({
  useCollectionsList: () => ({ data: [{ id: "c1", name: "Recipe" }], isLoading: false }),
}));
vi.mock("@/hooks/usePages", () => ({
  useAllPages: () => ({ data: { pages: [{ id: "p1", slug: "about", title: "About", status: "draft" }] } }),
}));
vi.mock("@/hooks/useMedia", () => ({ useUploadMedia: () => ({ isPending: false }) }));
vi.mock("@/hooks/useSiteUrl", () => ({ useSiteUrl: () => ({ siteUrl: "https://blog.example.test" }) }));

const show = () => render(<QuickActions />, { wrapper: MemoryRouter });
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("home screen shortcuts", () => {
  beforeEach(() => {
    saved = null;
    mutateAsync.mockClear();
  });

  it("shows a new-entry button per collection and View site when unset", () => {
    show();
    expect(screen.getByRole("link", { name: "New recipe" }).getAttribute("href")).toBe("/collections/c1/entries/new");
    expect(screen.getByRole("link", { name: "View site" }).getAttribute("href")).toBe("https://blog.example.test");
  });

  it("adds, reorders, removes and saves", () => {
    show();
    click("Edit shortcuts");
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "edit-page:p1" } });
    click("Move Edit About up");
    click("Remove New recipe");
    click("Save shortcuts");
    expect(mutateAsync).toHaveBeenCalledWith([{ type: "edit-page", pageId: "p1" }, { type: "view-site" }]);
  });

  it("keeps an unchanged standard list unset, and can reset", () => {
    saved = [{ type: "comments" }];
    show();
    click("Edit shortcuts");
    click("Use standard shortcuts");
    expect(mutateAsync).toHaveBeenCalledWith(null);
  });

  it("leaves out shortcuts whose target is gone", () => {
    saved = [{ type: "new-entry", collectionId: "gone" }, { type: "design" }];
    show();
    expect(screen.queryByRole("link", { name: /New/ })).toBeNull();
    expect(screen.getByRole("link", { name: "Design" })).toBeTruthy();
  });
});
