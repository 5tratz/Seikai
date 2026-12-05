import { invoke } from "@tauri-apps/api/core";

import type {
  Activity,
  ActivityRange,
  AdapterStatus,
  HistoryEntry,
  LocalProgress,
  LocalRefresh,
  PinnedAchievement,
  SessionRecord,
  Statistics,
  TrackingState,
  WishlistItem,
} from "../types/app";

// --- tracking ---------------------------------------------------------------

export function getTrackingState(): Promise<TrackingState> {
  return invoke<TrackingState>("get_tracking_state");
}

export function setTrackingEnabled(enabled: boolean): Promise<TrackingState> {
  return invoke<TrackingState>("set_tracking_enabled", { enabled });
}

export function setPollSeconds(seconds: number): Promise<TrackingState> {
  return invoke<TrackingState>("set_poll_seconds", { seconds });
}

export function setNotifyUnlocks(enabled: boolean): Promise<TrackingState> {
  return invoke<TrackingState>("set_notify_unlocks", { enabled });
}

export function getSessions(limit = 25): Promise<SessionRecord[]> {
  return invoke<SessionRecord[]>("get_sessions", { limit });
}

export function getHistory(limit = 60): Promise<HistoryEntry[]> {
  return invoke<HistoryEntry[]>("get_history", { limit });
}

export function getTodayPlaytime(): Promise<number> {
  return invoke<number>("get_today_playtime");
}

// --- hunting ----------------------------------------------------------------

export function listPinned(): Promise<PinnedAchievement[]> {
  return invoke<PinnedAchievement[]>("list_pinned");
}

export function pinAchievement(appid: number, apiName: string): Promise<void> {
  return invoke<void>("pin_achievement", { appid, apiName });
}

export function unpinAchievement(appid: number, apiName: string): Promise<void> {
  return invoke<void>("unpin_achievement", { appid, apiName });
}

export function setManualCounter(
  appid: number,
  apiName: string,
  current: number | null,
  target: number | null,
  unit: string | null,
): Promise<void> {
  return invoke<void>("set_manual_counter", { appid, apiName, current, target, unit });
}

export function setAchievementNote(
  appid: number,
  apiName: string,
  note: string | null,
): Promise<void> {
  return invoke<void>("set_achievement_note", { appid, apiName, note });
}

// --- statistics & wishlist --------------------------------------------------

export function getStatistics(): Promise<Statistics | null> {
  return invoke<Statistics | null>("get_statistics");
}

export function getActivity(range: ActivityRange): Promise<Activity | null> {
  return invoke<Activity | null>("get_activity", { range });
}

export function getWishlist(): Promise<WishlistItem[]> {
  return invoke<WishlistItem[]>("get_wishlist");
}

export function addToWishlist(appid: number, note?: string): Promise<void> {
  return invoke<void>("add_to_wishlist", { appid, note: note ?? null });
}

export function removeFromWishlist(appid: number): Promise<void> {
  return invoke<void>("remove_from_wishlist", { appid });
}

// --- game adapters ----------------------------------------------------------

/** `null` when no adapter is implemented for this game. */
export function getAdapterStatus(appid: number): Promise<AdapterStatus | null> {
  return invoke<AdapterStatus | null>("get_adapter_status", { appid });
}

export function refreshLocalProgress(appid: number): Promise<LocalRefresh> {
  return invoke<LocalRefresh>("refresh_local_progress", { appid });
}

export function getLocalProgress(appid: number): Promise<LocalProgress[]> {
  return invoke<LocalProgress[]>("get_local_progress", { appid });
}
