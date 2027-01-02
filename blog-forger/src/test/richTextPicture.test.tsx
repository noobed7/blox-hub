import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RichTextEditor } from "@/components/blog-builder/RichTextEditor";

vi.mock("@/components/media/MediaPicker", () => ({
  MediaPicker: ({ onSelect }: { onSelect: (m: unknown) => void }) => (
    <button onClick={() => onSelect({ type: "image", url: "https://cdn.test/a.jpg", name: "a.jpg" })}>pick</button>
  ),
}));

describe("pictures in rich text", () => {
  it("come from the media library without typing an address", async () => {
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
    const onChange = vi.fn();
    render(<RichTextEditor content="<p>Hi</p>" onChange={onChange} />);
    fireEvent.click(await screen.findByRole("button", { name: "Image" }));
    fireEvent.click(await screen.findByRole("button", { name: "Choose or upload a picture" }));
    fireEvent.click(screen.getByText("pick"));
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(onChange.mock.lastCall![0]).toContain('src="https://cdn.test/a.jpg"');
    vi.unstubAllGlobals();
  });
});
