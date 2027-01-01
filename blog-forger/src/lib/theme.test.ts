import { describe, expect, it } from "vitest";
import { hexToHsl, hslToHex, withOverrides } from "./theme";
import { themes } from "@/components/blog-builder/ThemeSelector";

describe("theme helpers", () => {
  it("converts between hex and the stored HSL triplet", () => {
    expect(hexToHsl("#ff0000")).toBe("0 100% 50%");
    expect(hslToHex("0 100% 50%")).toBe("#ff0000");
    expect(hslToHex("0 0% 100%")).toBe("#ffffff");
    const back = hslToHex(hexToHsl("#3a7f5c"));
    expect(back).toBe("#3a7f5c");
    expect(hexToHsl("#3a7f5c")).toMatch(/^\d+(\.\d+)? \d+(\.\d+)?% \d+(\.\d+)?%$/);
  });

  it("layers overrides over a preset and keeps unset values", () => {
    const base = themes[0];
    const out = withOverrides(base, { colors: { primary: "1 2% 3%" }, fonts: { bodyWeight: 300 } });
    expect(out.colors.primary).toBe("1 2% 3%");
    expect(out.colors.accent).toBe(base.colors.accent);
    expect(out.fonts.heading).toBe(base.fonts.heading);
    expect(out.fonts.bodyWeight).toBe(300);
    expect(withOverrides(base, null)).toEqual(base);
  });
});
