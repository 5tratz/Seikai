import { invoke } from "@tauri-apps/api/core";

export interface ExportResult {
  path: string;
  bytes: number;
  games: number;
  achievements: number;
  tracked: number;
}

export function exportData(): Promise<ExportResult> {
  return invoke<ExportResult>("export_data");
}

export function revealExport(path: string): Promise<void> {
  return invoke<void>("reveal_export", { path });
}
