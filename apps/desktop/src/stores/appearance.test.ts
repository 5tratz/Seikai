import { describe, expect, it } from "vitest";

import { applyAppearance, useAppearanceStore } from "./appearance";

describe("applyAppearance", () => {
  it("writes every appearance choice onto the root element", () => {
    applyAppearance({
      ...useAppearanceStore.getState(),
      theme: "daylight",
      accent: "mint",
      density: "compact",
      glass: false,
      backdrop: false,
      reduceMotion: true,
    });

    const root = document.documentElement;

    expect(root.dataset.theme).toBe("daylight");
    expect(root.dataset.accent).toBe("mint");
    expect(root.dataset.density).toBe("compact");
    expect(root.dataset.glass).toBe("off");
    expect(root.dataset.backdrop).toBe("off");
    expect(root.dataset.motion).toBe("off");
  });

  it("restores the default flags", () => {
    applyAppearance({ ...useAppearanceStore.getState(), theme: "aurora" });

    const root = document.documentElement;

    expect(root.dataset.theme).toBe("aurora");
    expect(root.dataset.glass).toBe("on");
    expect(root.dataset.backdrop).toBe("on");
    expect(root.dataset.motion).toBe("on");
  });
});

describe("appearance store", () => {
  it("defaults to Midnight", () => {
    expect(useAppearanceStore.getState().theme).toBe("midnight");
  });

  it("updates a single field without touching the rest", () => {
    const before = useAppearanceStore.getState();
    before.setAccent("ocean");

    const after = useAppearanceStore.getState();
    expect(after.accent).toBe("ocean");
    expect(after.theme).toBe(before.theme);
    expect(after.density).toBe(before.density);
  });
});
