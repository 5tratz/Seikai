/** Shapes returned by the Rust IPC layer. Keep in sync with `src-tauri/src/commands`. */

export interface AppInfo {
  name: string;
  version: string;
  tauriVersion: string;
  sqliteVersion: string;
  target: string;
  profile: string;
}

export interface DatabaseHealth {
  path: string;
  sizeBytes: number;
  schemaVersion: number;
  latestSchemaVersion: number;
  journalMode: string;
  foreignKeys: boolean;
  tableCount: number;
  sqliteVersion: string;
}

/** `AppError` is serialised by Rust as `{ code, message }`. */
export interface AppErrorPayload {
  code: string;
  message: string;
}
