import { invoke } from "@tauri-apps/api/core";

import type {
  Account,
  AccountStatus,
  Achievement,
  Dashboard,
  GameSummary,
  GameSync,
  LibraryFilter,
  LibraryGame,
  LibrarySort,
  LibrarySync,
} from "../types/steam";

export function getAccount(): Promise<AccountStatus> {
  return invoke<AccountStatus>("get_account");
}

/** Validates the key and profile against Steam, then stores them. */
export function linkAccount(apiKey: string, profile: string): Promise<Account> {
  return invoke<Account>("link_account", { apiKey, profile });
}

export function unlinkAccount(): Promise<void> {
  return invoke<void>("unlink_account");
}

export function syncLibrary(): Promise<LibrarySync> {
  return invoke<LibrarySync>("sync_library");
}

export function syncGame(appid: number): Promise<GameSync> {
  return invoke<GameSync>("sync_game", { appid });
}

export function getLibrary(
  search: string,
  sort: LibrarySort,
  filter: LibraryFilter,
): Promise<LibraryGame[]> {
  return invoke<LibraryGame[]>("get_library", {
    search: search.trim() === "" ? null : search.trim(),
    sort,
    filter,
  });
}

export function getGame(appid: number): Promise<GameSummary | null> {
  return invoke<GameSummary | null>("get_game", { appid });
}

export function getAchievements(appid: number): Promise<Achievement[]> {
  return invoke<Achievement[]>("get_achievements", { appid });
}

export function getDashboard(): Promise<Dashboard | null> {
  return invoke<Dashboard | null>("get_dashboard");
}

/** Opens the game's Steam store page in the default browser. */
export function openStorePage(appid: number): Promise<void> {
  return invoke<void>("open_store_page", { appid });
}

/** Opens the linked account's Steam profile in the default browser. */
export function openProfilePage(): Promise<void> {
  return invoke<void>("open_profile_page");
}

/** Opens a third-party achievement site for a game. */
export function openGameSite(appid: number, site: "steamhunters" | "steamdb"): Promise<void> {
  return invoke<void>("open_game_site", { appid, site });
}