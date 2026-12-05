import { invoke } from "@tauri-apps/api/core";

export interface OverlayPrefs {
  visible: boolean;
  opacity: number;
  shortcut: string;
}

export function getOverlayVisible(): Promise<boolean> {
  return invoke<boolean>("get_overlay_visible");
}

export function setOverlayVisible(visible: boolean): Promise<boolean> {
  return invoke<boolean>("set_overlay_visible", { visible });
}

export function getOverlayPrefs(): Promise<OverlayPrefs> {
  return invoke<OverlayPrefs>("get_overlay_prefs");
}

export function setOverlayOpacity(opacity: number): Promise<OverlayPrefs> {
  return invoke<OverlayPrefs>("set_overlay_opacity", { opacity });
}

export function setOverlayShortcut(shortcut: string): Promise<OverlayPrefs> {
  return invoke<OverlayPrefs>("set_overlay_shortcut", { shortcut });
}
