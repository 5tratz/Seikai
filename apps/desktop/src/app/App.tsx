import { QueryClientProvider } from "@tanstack/react-query";
import { HashRouter, Route, Routes } from "react-router-dom";

import { AchievementsScreen } from "../features/achievements/AchievementsScreen";
import { DashboardScreen } from "../features/dashboard/DashboardScreen";
import { GameDetailsScreen } from "../features/game-details/GameDetailsScreen";
import { HistoryScreen } from "../features/history/HistoryScreen";
import { HuntingScreen } from "../features/hunting/HuntingScreen";
import { LibraryScreen } from "../features/library/LibraryScreen";
import { LiveTrackingScreen } from "../features/live-tracking/LiveTrackingScreen";
import { NotFoundScreen } from "../features/not-found/NotFoundScreen";
import { ProfileScreen } from "../features/profile/ProfileScreen";
import { SettingsScreen } from "../features/settings/SettingsScreen";
import { StatisticsScreen } from "../features/statistics/StatisticsScreen";
import { WishlistScreen } from "../features/wishlist/WishlistScreen";
import { queryClient } from "../lib/queryClient";
import { AppShell } from "./AppShell";

/**
 * Hash routing keeps deep links working inside the Tauri asset protocol, where
 * the shell is a static bundle and no server can rewrite unknown paths.
 */
export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <HashRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<DashboardScreen />} />
            <Route path="library" element={<LibraryScreen />} />
            <Route path="hunting" element={<HuntingScreen />} />
            <Route path="tracking" element={<LiveTrackingScreen />} />
            <Route path="statistics" element={<StatisticsScreen />} />
            <Route path="wishlist" element={<WishlistScreen />} />
            <Route path="history" element={<HistoryScreen />} />
            <Route path="profile" element={<ProfileScreen />} />
            <Route path="settings" element={<SettingsScreen />} />
            <Route path="games/:appid" element={<GameDetailsScreen />} />
            <Route path="games/:appid/achievements" element={<AchievementsScreen />} />
            <Route path="*" element={<NotFoundScreen />} />
          </Route>
        </Routes>
      </HashRouter>
    </QueryClientProvider>
  );
}
