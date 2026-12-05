import { invoke } from "@tauri-apps/api/core";

export function getOverlayVisible(): Promise<boolean> {
  return invoke<boolean>("get_overlay_visible");
}

export function setOverlayVisible(visible: boolean): Promise<boolean> {
  return invoke<boolean>("set_overlay_visible", { visible });
}
