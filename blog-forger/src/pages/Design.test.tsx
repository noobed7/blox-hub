import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Design from "./Design";

const mutateAsync = vi.fn().mockResolvedValue({});
vi.mock("@/hooks/useSettings", () => ({
  useSettings: () => ({ data: { design: { colors: { primary: "10 20% 30%" } } }, isLoading: false, isError: false }),
  useUpdateSettings: () => ({ mutateAsync, isPending: false }),
}));
vi.mock("@/components/layout/AdminLayout", () => ({ AdminLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

describe("design screen", () => {
  it("saves a preset in place of custom colours, plus blog-wide text sizes", () => {
    render(<Design />);
    fireEvent.click(screen.getByRole("button", { name: /Forest/ }));
    fireEvent.click(screen.getAllByRole("button", { name: "2XL" })[0]);
    fireEvent.click(screen.getByRole("button", { name: /Save design/ }));
    expect(mutateAsync).toHaveBeenCalledWith({ design: { preset: "forest", parts: { title: { base: { fontSize: 28 } } } } });
  });
});
