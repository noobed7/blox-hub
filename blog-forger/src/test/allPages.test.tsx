import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { useAllPages } from "@/hooks/usePages";
import { pagesApi } from "@/lib/api";

it("loads every batch of pages", async () => {
  const list = vi.spyOn(pagesApi, "list").mockImplementation(async ({ page } = {}) => ({
    pages: [{ id: `p${page}` }] as never,
    total: 3,
    page: page!,
    limit: 100,
    totalPages: 3,
  }));
  const client = new QueryClient();
  const { result } = renderHook(() => useAllPages(), {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  });
  await waitFor(() => expect(result.current.data?.pages.map((p) => p.id)).toEqual(["p1", "p2", "p3"]));
  expect(list).toHaveBeenCalledTimes(3);
});
