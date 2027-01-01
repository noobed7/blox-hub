import { describe, expect, it } from "vitest";
import { SITE_STRINGS } from "./siteStrings";
import { t, resolveI18n, type StringKey } from "../../../../backend/src/render/i18n";

describe("builder site strings", () => {
  it("match the public site", () => {
    for (const language of ["en", "bg"] as const) {
      for (const [key, value] of Object.entries(SITE_STRINGS[language])) {
        expect(t(resolveI18n({ language }), key as StringKey), `${language}.${key}`).toBe(value);
      }
    }
  });
});
