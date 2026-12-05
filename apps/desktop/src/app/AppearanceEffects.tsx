import { useEffect } from "react";

import { applyAppearance, useAppearanceStore } from "../stores/appearance";

/** Keeps the document attributes in sync with the appearance store. */
export function AppearanceEffects() {
  const theme = useAppearanceStore((state) => state.theme);
  const accent = useAppearanceStore((state) => state.accent);
  const density = useAppearanceStore((state) => state.density);
  const glass = useAppearanceStore((state) => state.glass);
  const backdrop = useAppearanceStore((state) => state.backdrop);
  const reduceMotion = useAppearanceStore((state) => state.reduceMotion);

  useEffect(() => {
    applyAppearance(useAppearanceStore.getState());
  }, [theme, accent, density, glass, backdrop, reduceMotion]);

  return null;
}
