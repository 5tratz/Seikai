import { invoke } from "@tauri-apps/api/core";

import { isTauriRuntime } from "./system";

export interface LogInfo {
  directory: string;
  files: string[];
}

/**
 * Sends a frontend failure to the native log. Outside the desktop runtime it
 * falls back to the browser console, so development still shows it.
 */
export function reportFrontendError(message: string, stack?: string | null): Promise<void> {
  if (!isTauriRuntime()) {
    console.error(message, stack ?? "");
    return Promise.resolve();
  }

  return invoke<void>("log_frontend_error", { message, stack: stack ?? null }).catch(
    () => undefined,
  );
}

export function getLogInfo(): Promise<LogInfo> {
  return invoke<LogInfo>("get_log_info");
}

export function openLogFolder(): Promise<void> {
  return invoke<void>("open_log_folder");
}
