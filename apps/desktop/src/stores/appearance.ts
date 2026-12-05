import { create } from "zustand";
import { persist } from "zustand/middleware";

export type ThemeId = "midnight" | "aurora" | "daylight" | "amoled";
export type AccentId = "violet" | "magenta" | "ocean" | "mint" | "ember" | "gold";
export type DensityId = "comfortable" | "compact";

export interface AppearanceState {
  theme: ThemeId;
  accent: AccentId;
  density: DensityId;
  glass: boolean;
  backdrop: boolean;
  reduceMotion: boolean;
  setTheme: (theme: ThemeId) => void;
  setAccent: (accent: AccentId) => void;
  setDensity: (density: DensityId) => void;
  setGlass: (glass: boolean) => void;
  setBackdrop: (backdrop: boolean) => void;
  setReduceMotion: (reduceMotion: boolean) => void;
}

export const useAppearanceStore = create<AppearanceState>()(
  persist(
    (set) => ({
      theme: "midnight",
      accent: "violet",
      density: "comfortable",
      glass: true,
      backdrop: true,
      reduceMotion: false,
      setTheme: (theme) => set({ theme }),
      setAccent: (accent) => set({ accent }),
      setDensity: (density) => set({ density }),
      setGlass: (glass) => set({ glass }),
      setBackdrop: (backdrop) => set({ backdrop }),
      setReduceMotion: (reduceMotion) => set({ reduceMotion }),
    }),
    { name: "seikai.appearance" },
  ),
);

/** Writes the current appearance onto <html> so the CSS rules apply. */
export function applyAppearance(state: AppearanceState): void {
  const root = document.documentElement;
  root.dataset.theme = state.theme;
  root.dataset.accent = state.accent;
  root.dataset.density = state.density;
  root.dataset.glass = state.glass ? "on" : "off";
  root.dataset.backdrop = state.backdrop ? "on" : "off";
  root.dataset.motion = state.reduceMotion ? "off" : "on";
}
