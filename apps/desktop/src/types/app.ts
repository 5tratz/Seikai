/** Shapes for tracking, hunting, statistics, history and wishlist. */

export interface CurrentGame {
  appid: number;
  name: string;
  startedAt: number;
  sessionId: number;
}

export interface TrackingState {
  enabled: boolean;
  pollSeconds: number;
  notifyUnlocks: boolean;
  current: CurrentGame | null;
}

export interface SessionRecord {
  id: number;
  appid: number;
  gameName: string;
  startedAt: number;
  endedAt: number | null;
  durationSec: number | null;
  detectionSource: string;
}

export interface HistoryEntry {
  kind: "unlock" | "session";
  appid: number;
  appName: string;
  title: string;
  detail: string | null;
  iconUrl: string | null;
  occurredAt: number;
}

export interface PinnedAchievement {
  appid: number;
  appName: string;
  apiName: string;
  displayName: string;
  description: string;
  iconUrl: string | null;
  iconGrayUrl: string | null;
  isHidden: boolean;
  isUnlocked: boolean;
  unlockedAt: number | null;
  globalPercent: number | null;
  manualCurrent: number | null;
  manualTarget: number | null;
  manualUnit: string | null;
  targetNote: string | null;
  sortOrder: number;
}

export interface Bucket {
  label: string;
  count: number;
}

export interface RarestUnlock {
  appid: number;
  appName: string;
  apiName: string;
  displayName: string;
  iconUrl: string | null;
  globalPercent: number;
  unlockedAt: number | null;
}

export interface PlaytimeEntry {
  appid: number;
  name: string;
  iconUrl: string | null;
  minutes: number;
}

export interface WeekPoint {
  /** Unix seconds at the start of the week. */
  weekStart: number;
  count: number;
}

export interface Statistics {
  gamesOwned: number;
  gamesTracked: number;
  gamesPerfect: number;
  achievementsTotal: number;
  achievementsUnlocked: number;
  completionPercent: number | null;
  distribution: Bucket[];
  rarest: RarestUnlock[];
  topPlaytime: PlaytimeEntry[];
  unlocksByWeek: WeekPoint[];
}

// --- activity ---------------------------------------------------------------

export type ActivityRange = "7d" | "30d" | "365d" | "all";

export interface DayActivity {
  /** Local date, `YYYY-MM-DD`. */
  day: string;
  minutes: number;
  sessions: number;
}

export interface DayUnlocks {
  day: string;
  count: number;
}

export interface MostPlayed {
  appid: number;
  name: string;
  minutes: number;
}

export interface Streaks {
  current: number;
  longest: number;
  lastActiveDay: string | null;
}

export interface TierCount {
  label: string;
  minPercent: number;
  count: number;
}

export interface Activity {
  rangeDays: number;
  since: string | null;
  totalMinutes: number;
  sessions: number;
  gamesPlayed: number;
  achievementsUnlocked: number;
  mostPlayed: MostPlayed | null;
  daily: DayActivity[];
  unlockDays: DayUnlocks[];
  streaks: Streaks;
  tiers: TierCount[];
}

export interface WishlistItem {
  appid: number;
  name: string;
  iconUrl: string | null;
  headerUrl: string;
  addedAt: number;
  note: string | null;
  isOwned: boolean;
}

// --- game adapters ----------------------------------------------------------

export interface AdapterCapabilities {
  localSave: boolean;
  steamStats: boolean;
  manualCounters: boolean;
}

export interface AdapterStatus {
  adapterId: string;
  displayName: string;
  available: boolean;
  detail: string;
  savePath: string | null;
  modifiedAt: number | null;
  capabilities: AdapterCapabilities;
}

export interface LocalProgress {
  apiName: string;
  current: number;
  target: number;
  unit: string | null;
  observedAt: number;
}

export interface LocalRefresh {
  samples: number;
  status: AdapterStatus;
}
