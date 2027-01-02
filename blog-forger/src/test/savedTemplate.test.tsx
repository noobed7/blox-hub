import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderBuilder, text } from "./builderHarness";

vi.mock("@/components/layout/AdminLayout", () => ({
  AdminLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Save as template", () => {
  it("sends the page to the server under the name given", async () => {
    await renderBuilder({ content: [text("a", "Alpha")] });
    const sent: { url: string; body: string }[] = [];
    const inner = globalThis.fetch;
    vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
      if (init?.method === "POST") sent.push({ url: input, body: String(init.body) });
      return inner(input, init);
    });

    fireEvent.keyDown(screen.getByRole("button", { name: /More/ }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Save as template" }));
    fireEvent.change(screen.getByPlaceholderText("My Awesome Template"), { target: { value: "Landing" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Template" }));

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0].url).toMatch(/\/api\/templates$/);
    expect(JSON.parse(sent[0].body)).toMatchObject({ name: "Landing", components: [{ id: "a" }] });
    await screen.findByText(/Template .* saved/);
  });
});
