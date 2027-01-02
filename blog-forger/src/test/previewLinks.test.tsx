import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ComponentPreview } from "@/components/blog-builder/ComponentPreview";
import type { BlogComponent } from "@/components/blog-builder/types";

const show = (type: BlogComponent["type"], props: Record<string, unknown>) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ComponentPreview component={{ id: "b", type, props, order: 0 }} isSelected={false} />
    </QueryClientProvider>
  );

describe("links in the builder and Preview", () => {
  it.each<[BlogComponent["type"], Record<string, unknown>]>([
    ["text-block", { content: '<p><a href="/away">Go</a></p>' }],
    ["footer", { showNavigation: true, navItems: [{ label: "Go", link: "/away" }] }],
    ["category-tags", { tags: [{ label: "Go", link: "/away" }] }],
    ["sidebar", { links: [{ label: "Go", link: "/away" }] }],
    ["announcement-bar", { text: "Hi", linkText: "Go", linkUrl: "https://example.test" }],
    ["navigation", { items: [{ label: "Go", link: "/away" }] }],
  ])("do not navigate from a %s block", (type, props) => {
    show(type, props);
    // fireEvent returns false when the default action (navigating) was prevented.
    expect(fireEvent.click(screen.getByText("Go"))).toBe(false);
  });
});
