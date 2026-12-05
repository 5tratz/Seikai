import { useQuery, useQueryClient } from "@tanstack/react-query";
import { listen } from "@tauri-apps/api/event";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { EmptyState } from "../../components/EmptyState";
import { ErrorPanel } from "../../components/ErrorPanel";
import { Screen } from "../../components/Screen";
import { usePinToggle } from "../../hooks/usePinToggle";
import { formatPercent } from "../../lib/format";
import { describeError, isTauriRuntime } from "../../services/system";
import { getAchievements, getGame } from "../../services/steam";
import type { Achievement } from "../../types/steam";
import { AchievementList } from "./AchievementList";

type Filter = "all" | "locked" | "unlocked" | "hidden" | "rare";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "locked", label: "Locked" },
  { value: "unlocked", label: "Unlocked" },
  { value: "hidden", label: "Hidden" },
  { value: "rare", label: "Rare" },
];

function matches(achievement: Achievement, filter: Filter): boolean {
  switch (filter) {
    case "locked":
      return !achievement.isUnlocked;
    case "unlocked":
      return achievement.isUnlocked;
    case "hidden":
      return achievement.isHidden;
    case "rare":
      return achievement.globalPercent !== null && achievement.globalPercent < 5;
    default:
      return true;
  }
}

export function AchievementsScreen() {
  const { appid } = useParams<{ appid: string }>();
  const numericAppId = Number(appid);
  const [filter, setFilter] = useState<Filter>("all");

  const game = useQuery({
    queryKey: ["game", numericAppId],
    queryFn: () => getGame(numericAppId),
    enabled: Number.isFinite(numericAppId),
  });

  const achievements = useQuery({
    queryKey: ["achievements", numericAppId],
    queryFn: () => getAchievements(numericAppId),
    enabled: Number.isFinite(numericAppId),
  });

  const list = achievements.data ?? [];
  const visible = useMemo(() => list.filter((item) => matches(item, filter)), [list, filter]);
  const unlocked = list.filter((item) => item.isUnlocked).length;
  const queryClient = useQueryClient();

  // Pick up the achievement list imported when the game started.
  useEffect(() => {
    if (!isTauriRuntime()) return;

    let unlisten: (() => void) | undefined;
    void listen<number>("tracking://achievements-refreshed", (event) => {
      if (event.payload !== numericAppId) return;
      void queryClient.invalidateQueries({ queryKey: ["achievements", numericAppId] });
      void queryClient.invalidateQueries({ queryKey: ["game", numericAppId] });
    }).then((stop) => {
      unlisten = stop;
    });

    return () => unlisten?.();
  }, [numericAppId, queryClient]);
  const pinToggle = usePinToggle(numericAppId);

  return (
    <Screen
      eyebrow="Discover"
      title={game.data?.name ? `${game.data.name} - achievements` : "Achievement Explorer"}
      description={`Every achievement this game defines, with global rarity and unlock state. ${unlocked} of ${list.length} unlocked (${formatPercent(
        list.length > 0 ? (unlocked / list.length) * 100 : null,
      )}). Achievements with no available progress counter are shown without one.`}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {FILTERS.map((option) => {
          const active = filter === option.value;
          const count = list.filter((item) => matches(item, option.value)).length;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => setFilter(option.value)}
              aria-pressed={active}
              className={
                active
                  ? "rounded-full border border-accent/40 bg-accent-soft px-3 py-1 text-[11px] font-medium text-accent-bright"
                  : "rounded-full border border-line px-3 py-1 text-[11px] text-ink-dim transition-colors hover:bg-surface-2 hover:text-ink"
              }
            >
              {option.label}
              <span className="tabular ml-1.5 text-ink-faint">{count}</span>
            </button>
          );
        })}
        <Link
          to={`/games/${numericAppId}`}
          className="ml-auto text-[11px] text-ink-dim underline-offset-4 hover:text-ink hover:underline"
        >
          Back to game
        </Link>
      </div>

      {achievements.error ? (
        <ErrorPanel
          message={describeError(achievements.error)}
          onRetry={() => void achievements.refetch()}
        />
      ) : visible.length === 0 ? (
        <EmptyState
          title={list.length === 0 ? "Nothing cached for this game" : "No achievements match"}
          description={
            list.length === 0
              ? "Open the game and press 'Read achievements' to fetch its definitions from Steam."
              : "Try a different filter."
          }
        />
      ) : (
        <div className="rounded-[var(--radius-card)] border border-line bg-surface-1/50 px-4">
          <AchievementList
            achievements={visible}
            pinnedSet={pinToggle.pinnedSet}
            onTogglePin={(apiName) => pinToggle.toggle.mutate(apiName)}
            pinPending={pinToggle.toggle.isPending}
          />
        </div>
      )}
    </Screen>
  );
}
