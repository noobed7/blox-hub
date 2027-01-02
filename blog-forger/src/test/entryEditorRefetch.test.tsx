import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import EntryEditor from "@/pages/EntryEditor";
import { ENTRIES_QUERY_KEYS } from "@/hooks/useEntries";
import { categoriesApi, collectionsApi, entriesApi } from "@/lib/api";

vi.mock("@/components/layout/AdminLayout", () => ({
  AdminLayout: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/media/MediaPicker", () => ({ MediaPicker: () => null }));
vi.mock("@/hooks/useSiteUrl", () => ({ useSiteUrl: () => ({ siteUrl: "" }) }));

it("keeps typed text when the entry is refetched, and warns", async () => {
  const entry = {
    id: "e1", title: "Old", excerpt: null, status: "draft", data: {}, categoryIds: [], slug: "old",
  } as never;
  vi.spyOn(collectionsApi, "getById").mockResolvedValue({ id: "c1", name: "Thing", fields: [] } as never);
  vi.spyOn(categoriesApi, "list").mockResolvedValue([]);
  vi.spyOn(entriesApi, "getById").mockResolvedValue(entry);
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/collections/c1/entries/e1"]}>
        <Routes>
          <Route path="/collections/:collectionId/entries/:entryId" element={<EntryEditor />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
  const title = (await screen.findByPlaceholderText("Entry title")) as HTMLInputElement;
  await waitFor(() => expect(title.value).toBe("Old"));

  const refetched = (next: string) =>
    act(() => {
      client.setQueryData(ENTRIES_QUERY_KEYS.detail("e1"), { ...(entry as object), title: next });
    });
  refetched("Newer");
  await waitFor(() => expect(title.value).toBe("Newer"));

  fireEvent.change(title, { target: { value: "Mine" } });
  refetched("Theirs");
  await screen.findByRole("alert");
  expect(title.value).toBe("Mine");
});
