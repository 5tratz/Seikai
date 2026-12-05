import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  BarChart3,
  CalendarDays,
  Clock,
  ExternalLink,
  HardDrive,
  Hash,
  Loader2,
  RefreshCw,
  Star,
  Trophy,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { listen } from "@tauri-apps/api/event";

import { CompletionBar } from "../../components/CompletionBar";
import { EmptyState } from "../../components/EmptyState";
import { ErrorPanel } from "../../components/ErrorPanel";
import { Badge } from "../../components/ui/badge";
import { SafeImage } from "../../components/SafeImage";
import { usePinToggle } from "../../hooks/usePinToggle";
import {
  formatCount,
  formatDate,
  formatDateTime,
  formatPercent,
  formatPlaytimeHours,
  formatRelative,
} from "../../lib/format";
import { describeError, isTauriRuntime } from "../../services/system";
import { pushToast } from "../../stores/toasts";
import {
  getAchievements,
  getGame,
  openGameSite,
  openStorePage,
  syncGame,
} from "../../services/steam";
import {
  addToWishlist,
  getAdapterStatus,
  getLocalProgress,
  getWishlist,
  refreshLocalProgress,
  removeFromWishlist,
} from "../../services/app";
import { AchievementList } from "../achievements/AchievementList";

const MetaPill = ({ icon: Icon, children }: { icon: typeof Clock; children: ReactNode }) => (
  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/30 px-2.5 py-1 text-[10px] text-ink-dim backdrop-blur">
    <Icon className="size-3 text-ink-faint" aria-hidden="true" />
    {children}
  </span>
);

export function GameDetailsScreen() {
  const { appid } = useParams<{ appid: string }>();
  const numericAppId = Number(appid);
  const queryClient = useQueryClient();
  const [privacyNote, setPrivacyNote] = useState<string | null>(null);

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

  const sync = useMutation({
    mutationFn: () => syncGame(numericAppId),
    onSuccess: async (result) => {
      setPrivacyNote(result.privacyError);
      await queryClient.invalidateQueries({ queryKey: ["game", numericAppId] });
      await queryClient.invalidateQueries({ queryKey: ["achievements", numericAppId] });
      await queryClient.invalidateQueries({ queryKey: ["library"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });

      const unlocked = result.unlockState?.unlocked ?? 0;
      const total = result.unlockState?.total ?? result.schemaAchievements;
      const fresh = result.unlockState?.newlyUnlocked.length ?? 0;

      pushToast({
        tone: result.privacyError ? "warning" : "success",
        title: result.privacyError ? "Achievement list refreshed" : "Achievements refreshed",
        description: result.privacyError
          ? "The list and rarity came from Steam; your unlock state is private, so it could not be read."
          : `${unlocked} of ${total} unlocked${fresh > 0 ? `, ${fresh} new` : ""}.`,
      });
    },
    onError: (error) => {
      pushToast({
        tone: "error",
        title: "Could not refresh achievements",
        description: describeError(error),
      });
    },
  });

  const pinToggle = usePinToggle(numericAppId);

  const wishlist = useQuery({ queryKey: ["wishlist"], queryFn: getWishlist });
  const inWishlist = wishlist.data?.some((item) => item.appid === numericAppId) ?? false;

  const toggleWishlist = useMutation({
    mutationFn: async () => {
      if (inWishlist) {
        await removeFromWishlist(numericAppId);
      } else {
        await addToWishlist(numericAppId);
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["wishlist"] });
      pushToast({
        tone: "success",
        title: inWishlist ? "Removed from backlog" : "Added to backlog",
      });
    },
  });

  const openStore = useMutation({
    mutationFn: () => openStorePage(numericAppId),
  });

  const openSite = useMutation({
    mutationFn: (site: "steamhunters" | "steamdb") => openGameSite(numericAppId, site),
  });

  const adapter = useQuery({
    queryKey: ["adapter", numericAppId],
    queryFn: () => getAdapterStatus(numericAppId),
    enabled: Number.isFinite(numericAppId),
  });

  const localProgress = useQuery({
    queryKey: ["local-progress", numericAppId],
    queryFn: () => getLocalProgress(numericAppId),
    enabled: Number.isFinite(numericAppId),
  });

  const refreshLocal = useMutation({
    mutationFn: () => refreshLocalProgress(numericAppId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["local-progress", numericAppId] });
      await queryClient.invalidateQueries({ queryKey: ["adapter", numericAppId] });
    },
  });

  // A background sync runs when the game starts; refresh the view when it lands.
  useEffect(() => {
    if (!isTauriRuntime()) return;

    let unlisten: (() => void) | undefined;
    void listen<number>("tracking://achievements-refreshed", (event) => {
      if (event.payload !== numericAppId) return;

      pushToast({
        tone: "info",
        title: "Achievement list imported",
        description: "Seikai read this game's achievements from Steam when it launched.",
      });

      void queryClient.invalidateQueries({ queryKey: ["achievements", numericAppId] });
      void queryClient.invalidateQueries({ queryKey: ["game", numericAppId] });
    }).then((stop) => {
      unlisten = stop;
    });

    return () => unlisten?.();
  }, [numericAppId, queryClient]);
  const progressMap = useMemo(() => {
    const map = new Map<string, { current: number; target: number; unit: string | null }>();
    for (const entry of localProgress.data ?? []) {
      map.set(entry.apiName, {
        current: entry.current,
        target: entry.target,
        unit: entry.unit,
      });
    }
    return map;
  }, [localProgress.data]);

  const lastLocalRead = localProgress.data?.[0]?.observedAt ?? null;

  const detail = game.data;

  if (game.isPending) {
    return <p className="text-sm text-ink-faint">Loading game…</p>;
  }

  if (!detail) {
    return (
      <div className="space-y-6">
        <Link
          to="/library"
          className="inline-flex items-center gap-1.5 text-xs text-ink-dim hover:text-ink"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Library
        </Link>
        <EmptyState
          icon={Trophy}
          title="This game is not in your cached library"
          description="Refresh your library first, then open the game again."
        />
      </div>
    );
  }

  const list = achievements.data ?? [];
  const unlocked = list.filter((achievement) => achievement.isUnlocked).length;
  const total = detail.achievementTotal ?? list.length;
  const notRead = detail.schemaSyncedAt === null && list.length === 0;

  return (
    <div className="space-y-7">
      <Link
        to="/library"
        className="inline-flex items-center gap-1.5 text-xs text-ink-dim hover:text-ink"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" />
        Library
      </Link>

      <section className="relative overflow-hidden rounded-[var(--radius-card)] border border-line">
        <div className="aspect-[3.1/1] max-h-[280px] w-full">
          <SafeImage
            src={detail.heroUrl}
            fallbackSrc={detail.headerUrl}
            className="h-full w-full object-cover object-center opacity-80"
            fallbackClassName="h-full w-full border-0"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-surface-0 via-surface-0/60 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <h1 className="truncate text-[24px] leading-tight font-semibold tracking-tight text-ink">
                {detail.name}
              </h1>

              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <MetaPill icon={Clock}>
                  Playtime: {formatPlaytimeHours(detail.playtimeMinutes)}
                </MetaPill>
                <MetaPill icon={CalendarDays}>
                  {detail.lastPlayedAt ? `Played ${formatDate(detail.lastPlayedAt)}` : "Never played"}
                </MetaPill>
                <MetaPill icon={Hash}>AppID {detail.appid}</MetaPill>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openStore.mutate()}
                disabled={openStore.isPending}
                title="Open the Steam store page"
                aria-label="Open the Steam store page"
                className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface-0/60 px-3 py-2 text-xs text-ink backdrop-blur transition-colors hover:bg-surface-2 disabled:opacity-60"
              >
                <ExternalLink className="size-3.5" aria-hidden="true" />
                Store page
              </button>

              <button
                type="button"
                onClick={() => openSite.mutate("steamhunters")}
                disabled={openSite.isPending}
                title="Steam Hunters"
                aria-label="Open this game on Steam Hunters"
                className="inline-flex size-9 items-center justify-center rounded-lg border border-line-strong bg-surface-0/60 text-ink backdrop-blur transition-colors hover:bg-surface-2 disabled:opacity-60"
              >
                <Trophy className="size-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => openSite.mutate("steamdb")}
                disabled={openSite.isPending}
                title="SteamDB"
                aria-label="Open this game on SteamDB"
                className="inline-flex size-9 items-center justify-center rounded-lg border border-line-strong bg-surface-0/60 text-ink backdrop-blur transition-colors hover:bg-surface-2 disabled:opacity-60"
              >
                <BarChart3 className="size-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => toggleWishlist.mutate()}
                disabled={toggleWishlist.isPending}
                aria-pressed={inWishlist}
                title={inWishlist ? "Remove from backlog" : "Add to backlog"}
                aria-label={inWishlist ? "Remove from backlog" : "Add to backlog"}
                className="inline-flex size-9 items-center justify-center rounded-lg border border-line-strong bg-surface-0/60 text-ink backdrop-blur transition-colors hover:bg-surface-2 disabled:opacity-60"
              >
                <Star
                  className={inWishlist ? "size-4 fill-accent text-accent" : "size-4"}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={() => sync.mutate()}
                disabled={sync.isPending}
                title={sync.isPending ? "Reading from Steam..." : "Refresh achievements"}
                aria-label={sync.isPending ? "Reading achievements from Steam" : "Refresh achievements"}
                className="inline-flex size-9 items-center justify-center rounded-lg border border-line-strong bg-surface-0/60 text-ink backdrop-blur transition-colors hover:bg-surface-2 disabled:opacity-60"
              >
                {sync.isPending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="size-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-[var(--radius-card)] border border-line bg-surface-1/70 p-4">
          <p className="text-[10px] tracking-[0.14em] text-ink-faint uppercase">Completion</p>
          <p className="tabular mt-1.5 text-2xl font-semibold text-ink">
            {formatPercent(detail.completionPercent)}
          </p>
          <CompletionBar percent={detail.completionPercent} className="mt-3" />
        </div>
        <div className="rounded-[var(--radius-card)] border border-line bg-surface-1/70 p-4">
          <p className="text-[10px] tracking-[0.14em] text-ink-faint uppercase">Achievements</p>
          <p className="tabular mt-1.5 text-2xl font-semibold text-ink">
            {formatCount(unlocked)}
            <span className="text-sm text-ink-faint"> / {formatCount(total)}</span>
          </p>
          <p className="mt-2 text-[11px] text-ink-faint">
            {list.length > 0 ? "Unlock state from Steam" : "Read once to see unlock state"}
          </p>
        </div>
        <div className="rounded-[var(--radius-card)] border border-line bg-surface-1/70 p-4">
          <p className="text-[10px] tracking-[0.14em] text-ink-faint uppercase">Last synced</p>
          <p className="mt-1.5 text-sm text-ink">
            {detail.achievementsSyncedAt
              ? formatDate(detail.achievementsSyncedAt)
              : detail.schemaSyncedAt
                ? formatDate(detail.schemaSyncedAt)
                : "never"}
          </p>
          <p className="mt-2 text-[11px] leading-relaxed text-ink-faint">
            Achievements are read on demand and cached locally.
          </p>
        </div>
        <div className="rounded-[var(--radius-card)] border border-line bg-surface-1/70 p-4">
          <p className="text-[10px] tracking-[0.14em] text-ink-faint uppercase">
            Latest achievement
          </p>

          {detail.latestUnlock ? (
            <div className="mt-1.5 flex items-center gap-2.5">
              <SafeImage
                src={detail.latestUnlock.iconUrl}
                className="size-9 shrink-0 rounded-md border-2 border-accent/40 object-cover"
                fallbackClassName="rounded-md"
              />
              <div className="min-w-0">
                <p className="truncate text-[12px] font-medium text-ink">
                  {detail.latestUnlock.displayName}
                </p>
                <p className="text-[9.5px] leading-snug text-ink-faint">
                  {formatDateTime(detail.latestUnlock.unlockedAt)}
                </p>
              </div>
            </div>
          ) : (
            <p className="mt-2 text-[11px] text-ink-faint">Nothing unlocked yet.</p>
          )}
        </div>
      </section>

      {adapter.data ? (
        <section className="rounded-[var(--radius-card)] border border-line bg-surface-1/60 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <HardDrive className="size-4 text-ink-faint" aria-hidden="true" />
                <h2 className="text-sm font-medium text-ink">Local save data</h2>
                <Badge tone={adapter.data.available ? "detected" : "neutral"}>
                  {adapter.data.available ? "Save found" : "Not found"}
                </Badge>
              </div>
              <p className="mt-1.5 max-w-xl text-[11px] leading-relaxed text-ink-dim">
                {adapter.data.detail}
              </p>
              {adapter.data.savePath ? (
                <p
                  className="mt-1.5 truncate font-mono text-[10px] text-ink-faint"
                  title={adapter.data.savePath}
                >
                  {adapter.data.savePath}
                </p>
              ) : null}
              {lastLocalRead ? (
                <p className="mt-1 text-[10px] text-ink-faint">
                  Last read {formatRelative(lastLocalRead)}
                </p>
              ) : null}
            </div>

            <button
              type="button"
              onClick={() => refreshLocal.mutate()}
              disabled={!adapter.data.available || refreshLocal.isPending}
              className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-line-strong px-3 py-2 text-xs text-ink transition-colors hover:bg-surface-2 disabled:opacity-50"
            >
              {refreshLocal.isPending ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="size-3.5" aria-hidden="true" />
              )}
              {refreshLocal.isPending ? "Reading save…" : "Read save file"}
            </button>
          </div>

          {refreshLocal.error ? (
            <div className="mt-3">
              <ErrorPanel message={describeError(refreshLocal.error)} />
            </div>
          ) : null}

          {refreshLocal.data ? (
            <p className="mt-2 text-[11px] text-verified" role="status">
              Read {refreshLocal.data.samples} declared progress rules from the save file.
            </p>
          ) : null}
        </section>
      ) : null}

      {sync.error ? <ErrorPanel message={describeError(sync.error)} /> : null}

      {privacyNote ? (
        <div className="rounded-[var(--radius-card)] border border-manual/30 bg-manual/10 px-4 py-3.5">
          <p className="text-sm text-manual">Unlock state unavailable</p>
          <p className="mt-1 text-xs leading-relaxed text-ink-dim">{privacyNote}</p>
        </div>
      ) : null}

      <section className="rounded-[var(--radius-card)] border border-line bg-surface-1/50 px-4">
        {notRead ? (
          <div className="py-10 text-center">
            <p className="text-sm text-ink">Achievements have not been read yet</p>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-ink-dim">
              Seikai only reads a game's achievement list when you ask it to, to respect your Steam
              API quota.
            </p>
            <button
              type="button"
              onClick={() => sync.mutate()}
              disabled={sync.isPending}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-accent px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-accent-bright disabled:opacity-60"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Read achievements
            </button>
          </div>
        ) : list.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm text-ink">No achievements</p>
            <p className="mt-1.5 text-xs text-ink-dim">
              Steam reports no achievement definitions for this game.
            </p>
          </div>
        ) : (
          <AchievementList
            achievements={list}
            pinnedSet={pinToggle.pinnedSet}
            onTogglePin={(apiName) => pinToggle.toggle.mutate(apiName)}
            pinPending={pinToggle.toggle.isPending}
            progress={progressMap}
          />
        )}
      </section>
    </div>
  );
}
