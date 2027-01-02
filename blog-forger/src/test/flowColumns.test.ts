import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flowColumns } from "@style";

const size = (el: HTMLElement, width: number, height: number) => {
  Object.defineProperty(el, "offsetWidth", { value: width });
  Object.defineProperty(el, "offsetHeight", { value: height });
};

/** Two columns side by side, each [width, height]; says which one stays put, if any. */
const flowOf = (left: [number, number], right: [number, number]) => {
  document.body.innerHTML = `<div style="flex-direction: row"><div data-bf-col="left"></div><div data-bf-col="right"></div></div>`;
  const layout = document.body.firstElementChild as HTMLElement;
  size(layout.children[0] as HTMLElement, ...left);
  size(layout.children[1] as HTMLElement, ...right);
  const stop = flowColumns(layout);
  const flow = layout.getAttribute("data-bf-flow");
  stop();
  return flow;
};

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
});
afterEach(() => vi.unstubAllGlobals());

describe("using the space under the shorter column", () => {
  it("lets the wide column flow under a shorter side column, on either side", () => {
    expect(flowOf([800, 1500], [300, 600])).toBe("right");
    expect(flowOf([300, 600], [800, 1500])).toBe("left");
  });

  it("never moves blocks out of a side column, however tall it is", () => {
    expect(flowOf([800, 600], [300, 1500])).toBeNull();
    expect(flowOf([300, 1500], [800, 600])).toBeNull();
  });

  it("treats equal columns alike", () => {
    expect(flowOf([500, 1500], [500, 600])).toBe("right");
    expect(flowOf([500, 600], [500, 1500])).toBe("left");
  });
});
