import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PendingBanner } from "./PendingChanges";

const page = { id: "p", slug: "about", title: "About", published: true };

describe("pending changes banner", () => {
  it("says what publishing also changes, and how many pages it reaches", () => {
    const onDiscard = vi.fn();
    render(
      <PendingBanner
        items={{ design: { publishedPages: 3 }, blocks: [{ id: "s", name: "Footer", pages: [page] }] }}
        onDiscard={onDiscard}
        discardDisabled={false}
      />
    );
    expect(screen.getByText(/every page, including 3 pages already live/)).toBeTruthy();
    expect(screen.getByText(/"Footer", also on 1 other page\./)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Discard these changes" }));
    expect(onDiscard).toHaveBeenCalled();
  });

  it("is hidden when nothing is pending", () => {
    const { container } = render(<PendingBanner items={{ design: null, blocks: [] }} onDiscard={() => {}} discardDisabled={false} />);
    expect(container.textContent).toBe("");
  });
});
