import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Design from "./Design";

const mutateAsync = vi.fn().mockResolvedValue({});
let designDraft: object | null = null;
vi.mock("@/hooks/useSettings", () => ({
  useSettings: () => ({ data: { design: { colors: { primary: "10 20% 30%" } }, designDraft }, isLoading: false, isError: false }),
  useUpdateSettings: () => ({ mutateAsync, isPending: false }),
}));
vi.mock("@/hooks/useUnsavedGuard", () => ({ useUnsavedGuard: () => ({}) }));
vi.mock("@tanstack/react-query", () => ({ useQueryClient: () => ({}) }));
vi.mock("@/components/layout/AdminLayout", () => ({ AdminLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

describe("design screen", () => {
  it("saves a preset in place of custom colours, plus blog-wide text sizes", () => {
    render(<Design />);
    fireEvent.click(screen.getByRole("button", { name: /Forest/ }));
    fireEvent.click(screen.getAllByRole("button", { name: "2XL" })[0]);
    fireEvent.click(screen.getByRole("button", { name: /Save and make live/ }));
    expect(mutateAsync).toHaveBeenCalledWith({
      design: { preset: "forest", parts: { title: { base: { fontSize: 28 } } } },
      designBase: { colors: { primary: "10 20% 30%" } },
    });
  });

  it("shows the builder's draft changes and only replaces them having named them", () => {
    designDraft = { preset: "forest" };
    render(<Design />);
    expect(screen.getByRole("status").textContent).toMatch(/not live yet/);
    fireEvent.click(screen.getByRole("button", { name: /Save and make live/ }));
    expect(mutateAsync).toHaveBeenLastCalledWith({ design: { preset: "forest" }, designBase: { preset: "forest" } });
  });
});
