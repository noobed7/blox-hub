import { describe, expect, it } from "vitest";
import { compileStyles, stylesError, blockParts } from "@style";
import { readStyle, setStyle, withDesignStyles } from "./styleModel";

describe("style editor model", () => {
  it("keeps a computer-only value apart and lets a value for every screen replace it", () => {
    let styles = setStyle(undefined, "title", "base", "fontSize", 20);
    styles = setStyle(styles, "title", "wide", "fontSize", 40);
    expect(readStyle(styles, "title", "base", "fontSize")).toBe(20);
    expect(readStyle(styles, "title", "wide", "fontSize")).toBe(40);
    expect(stylesError(blockParts("hero"), styles)).toBeNull();
    styles = setStyle(styles, "title", "base", "fontSize", 24);
    expect(styles).toEqual({ title: { base: { fontSize: 24 } } });
  });

  it("leaves nothing behind after a reset", () => {
    const styles = setStyle(undefined, "title", "wide", "color", "primary");
    expect(setStyle(styles, "title", "base", "color", undefined)).toBeUndefined();
    const design = withDesignStyles({ preset: "ocean" }, "hero", { title: { base: { fontSize: 30 } } });
    expect(withDesignStyles(design, "hero", undefined)).toEqual({ preset: "ocean" });
    expect(withDesignStyles({ parts: {} }, null, undefined)).toEqual({});
  });

  it("gives a single block precedence over its type and the whole blog", () => {
    const design = withDesignStyles(
      withDesignStyles({}, null, { title: { base: { fontSize: 20 } } }),
      "hero",
      { title: { base: { fontSize: 30 } } }
    );
    const css = compileStyles(design, [{ id: "a", type: "hero", styles: setStyle(undefined, "title", "base", "fontSize", 40) }]);
    const attributes = (size: number) =>
      css.split("\n").find((line) => line.includes(`font-size:${size}px`))!.split("{")[0].match(/\[[^\]]*\]/g)!.length;
    expect(attributes(20)).toBeLessThan(attributes(30));
    expect(attributes(30)).toBeLessThan(attributes(40));
  });
});
