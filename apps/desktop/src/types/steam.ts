/** Shapes returned by the Steam-facing Rust commands. Keep in sync with `src/repo`. */

export interface Account {
  id: number;
  steamid64: string;
  personaName: string;
  avatarUrl: string | null;
  profileUrl: string | null;
  visibility: string;
  linkedAt: number;
  lastSyncedAt: number | null;
}

export interface AccountStatus {
  account: Account | null;
  hasApiKey: boolean;
}

export interface LibraryGame {
  appid: number;
  name: string;
  iconUrl: string | null;
  headerUrl: string;
  heroUrl: string;
  playtimeMinutes: number;
  lastPlayedAt: number | null;
  hasCommunityVisibleStats: boolean;
  achievementTotal: number | null;
  achievementUnlocked: number;
  completionPercent: number | null;
}

export interface GameSummary extends LibraryGame {
  schemaSyncedAt: number | null;
  achievementsSyncedAt: number | null;
  latestUnlock: {
    apiName: string;
    displayName: string;
    iconUrl: string | null;
    unlockedAt: number;
  } | null;
}

export interface Achievement {
  apiName: string;
  displayName: string;
  description: string;
  isHidden: boolean;
  isUnlocked: boolean;
  unlockedAt: number | null;
  iconUrl: string | null;
  iconGrayUrl: string | null;
  globalPercent: number | null;
  rarity: string | null;
}

export interface RecentUnlock {
  appid: number;
  appName: string;
  apiName: string;
  displayName: string;
  iconUrl: string | null;
  unlockedAt: number;
}

export interface Dashboard {
  gamesOwned: number;
  gamesWithAchievements: number;
  gamesPerfect: number;
  achievementsUnlocked: number;
  achievementsTotal: number;
  completionPercent: number | null;
  recentGames: LibraryGame[];
  recentUnlocks: RecentUnlock[];
}

export interface AchievementSync {
  total: number;
  unlocked: number;
  newlyUnlocked: string[];
}

export interface GameSync {
  appid: number;
  schemaAchievements: number;
  rarityEntries: number;
  unlockState: AchievementSync | null;
  privacyError: string | null;
  syncedAt: number;
}

export interface LibrarySync {
  games: number;
  syncedAt: number;
}

export type LibrarySort = "recent" | "playtime" | "name" | "completion" | "unplayed";
export type LibraryFilter =
  | "all"
  | "incomplete"
  | "perfect"
  | "unplayed"
  | "no_achievements";
