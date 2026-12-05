import { invoke } from "@tauri-apps/api/core";

import type { UpdateCheck } from "../types/update";

export function checkForUpdates(): Promise<UpdateCheck> {
  return invoke<UpdateCheck>("check_for_updates");
}

export function dismissUpdate(version: string): Promise<void> {
  return invoke<void>("dismiss_update", { version });
}

/** Only the project's own GitHub pages are accepted by the backend. */
export function openReleasePage(url: string): Promise<void> {
  return invoke<void>("open_release_page", { url });
}

export function getAutostart(): Promise<boolean> {
  return invoke<boolean>("get_autostart");
}

export function setAutostart(enabled: boolean): Promise<boolean> {
  return invoke<boolean>("set_autostart", { enabled });
}
