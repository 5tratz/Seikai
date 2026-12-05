import { invoke } from "@tauri-apps/api/core";

import type { AppInfo, DatabaseHealth } from "../types/system";

export function getAppInfo(): Promise<AppInfo> {
  return invoke<AppInfo>("app_info");
}

export function getDatabaseHealth(): Promise<DatabaseHealth> {
  return invoke<DatabaseHealth>("database_health");
}

/**
 * True when running inside the Tauri desktop runtime.
 *
 * `pnpm dev` also opens in a normal browser for quick UI work, where IPC is
 * unavailable; the UI must degrade to a quiet "runtime unavailable" state
 * rather than throwing.
 */
export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

/** Human-readable text for anything the IPC layer rejects with. */
export function describeError(error: unknown): string {
  if (typeof error === "string") {
    return error;
  }
  if (error instanceof Error) {
    return error.message;
  }
  if (error && typeof error === "object" && "message" in error) {
    const { message } = error as { message?: unknown };
    if (typeof message === "string" && message.length > 0) {
      return message;
    }
  }
  return "An unexpected error occurred.";
}
