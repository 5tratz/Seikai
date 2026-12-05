import { QueryClientProvider } from "@tanstack/react-query";
import { HashRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";

import { LogoMark } from "./LogoMark";
import { useAccount } from "../hooks/useAccount";
import { AchievementsScreen } from "../features/achievements/AchievementsScreen";
import { DashboardScreen } from "../features/dashboard/DashboardScreen";
import { GameDetailsScreen } from "../features/game-details/GameDetailsScreen";
import { HistoryScreen } from "../features/history/HistoryScreen";
import { HuntingScreen } from "../features/hunting/HuntingScreen";
import { LibraryScreen } from "../features/library/LibraryScreen";
import { LiveTrackingScreen } from "../features/live-tracking/LiveTrackingScreen";
import { NotFoundScreen } from "../features/not-found/NotFoundScreen";
import { OnboardingScreen } from "../features/onboarding/OnboardingScreen";
import { OverlayScreen } from "../features/overlay/OverlayScreen";
import { ProfileScreen } from "../features/profile/ProfileScreen";
import { SettingsScreen } from "../features/settings/SettingsScreen";
import { StatisticsScreen } from "../features/statistics/StatisticsScreen";
import { WishlistScreen } from "../features/wishlist/WishlistScreen";
import { queryClient } from "../lib/queryClient";
import { describeError, isTauriRuntime } from "../services/system";
import { Toasts } from "../components/Toasts";
import { AppearanceEffects } from "./AppearanceEffects";
import { AppShell } from "./AppShell";

function Splash({ message }: { message?: string }) {
  return (
    <div className="app-backdrop flex min-h-full flex-col items-center justify-center gap-4 px-8 text-center">
      <LogoMark className="size-11" />
      <div>
        <p className="text-sm font-medium text-ink">Seikai</p>
        <p className="mt-1 max-w-md text-xs leading-relaxed text-ink-dim">
          {message ?? "Starting the local runtime…"}
        </p>
      </div>
    </div>
  );
}

/** Blocks the app until an account is linked, and keeps the workspace offline-first. */
function AccountGate() {
  const account = useAccount();

  if (!isTauriRuntime()) {
    return (
      <Splash message="The desktop runtime is not available in a browser tab. Start Seikai with `pnpm tauri dev`, or run the installed app." />
    );
  }

  if (account.isPending) {
    return <Splash />;
  }

  if (account.error) {
    return <Splash message={describeError(account.error)} />;
  }

  if (!account.data?.account) {
    return <Navigate to="/onboarding" replace />;
  }

  return <Outlet />;
}

function OnboardingRoute() {
  const account = useAccount();

  if (account.isPending) {
    return <Splash />;
  }

  if (account.data?.account) {
    return <Navigate to="/" replace />;
  }

  return <OnboardingScreen />;
}

/**
 * Hash routing keeps deep links working inside the Tauri asset protocol, where
 * the shell is a static bundle and no server can rewrite unknown paths.
 */
export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppearanceEffects />
      <HashRouter>
        <Routes>
          {/* The overlay window loads this route in its own webview. */}
          <Route path="/overlay" element={<OverlayScreen />} />
          <Route path="/onboarding" element={<OnboardingRoute />} />
          <Route element={<AccountGate />}>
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
          </Route>
        </Routes>
      </HashRouter>
      <Toasts />
    </QueryClientProvider>
  );
}
