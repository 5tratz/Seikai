import { describe, expect, it } from "vitest";

import { dictionaries, translate } from "./index";
import { en } from "./locales/en";

describe("translate", () => {
  it("returns the plain string for a known key", () => {
    expect(translate(en, "nav.dashboard")).toBe("Dashboard");
  });

  it("interpolates variables without leaving braces behind", () => {
    expect(translate(en, "header.tracking", { game: "Hades" })).toBe("Tracking Hades");
    expect(translate(en, "update.available", { version: "0.0.2" })).toBe(
      "Seikai 0.0.2 is available",
    );
  });

  it("falls back to the key so a missing translation is visible, never blank", () => {
    // @ts-expect-error deliberately not a translation key
    expect(translate(en, "does.not.exist")).toBe("does.not.exist");
  });

  it("keeps every registered language on the same key set", () => {
    const expected = Object.keys(en).sort();
    for (const [locale, dictionary] of Object.entries(dictionaries)) {
      expect(Object.keys(dictionary).sort(), locale).toEqual(expected);
    }
  });
});
