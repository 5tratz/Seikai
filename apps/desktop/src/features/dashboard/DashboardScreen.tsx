import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../components/ui/card";
import { CompletionBar } from "../../components/CompletionBar";
import { EmptyState } from "../../components/EmptyState";
import { ErrorPanel } from "../../components/ErrorPanel";
import { Screen } from "../../components/Screen";
import { useAccount } from "../../hooks/useAccount";
import { formatCount, formatDate, formatPercent, formatPlaytime } from "../../lib/format";
import { describeError } from "../../services/system";
import { getDashboard } from "../../services/steam";
import { SystemStatusCard } from "./SystemStatusCard";

export function DashboardScreen() {
  const account = useAccount();
  const dashboard = useQuery({
    queryKey: ["dashboard"],
    queryFn: getDashboard,
  });

  const data = dashboard.data;
  const persona = account.data?.account?.personaName;

  return (
    <Screen
      eyebrow="Overview"
      title={persona ? `Welcome back, ${persona}` : "Dashboard"}
      description="Completion across the library Seikai has actually read. Any game whose achievement list has not been fetched is excluded rather than counted as unfinished."
    >
      {dashboard.error ? (
        <ErrorPanel message={describeError(dashboard.error)} onRetry={() => void dashboard.refetch()} />
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Games owned" value={data ? formatCount(data.gamesOwned) : "—"} hint="from Steam" />
        <StatCard
          label="Achievements unlocked"
          value={data ? formatCount(data.achievementsUnlocked) : "—"}
          hint={data ? `of ${formatCount(data.achievementsTotal)} read` : ""}
        />
        <StatCard
          label="Completion"
          value={data ? formatPercent(data.completionPercent) : "—"}
          hint="across read games"
          bar={data?.completionPercent ?? null}
        />
        <StatCard
          label="Perfect games"
          value={data ? formatCount(data.gamesPerfect) : "—"}
          hint="100% achievements"
        />
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Recently played</CardTitle>
                <Link
                  to="/library"
                  className="text-[11px] text-ink-dim underline-offset-4 hover:text-ink hover:underline"
                >
                  Library
                </Link>
              </div>
              <CardDescription>Last games Steam reported playtime for.</CardDescription>
            </CardHeader>
            <CardContent>
              {data && data.recentGames.length > 0 ? (
                <ul className="space-y-2.5">
                  {data.recentGames.map((game) => (
                    <li key={game.appid}>
                      <Link
                        to={`/games/${game.appid}`}
                        className="group flex items-center gap-3 rounded-lg px-2 py-1.5 -mx-2 transition-colors hover:bg-surface-2/70"
                      >
                        {game.iconUrl ? (
                          <img
                            src={game.iconUrl}
                            alt=""
                            width={32}
                            height={32}
                            loading="lazy"
                            className="size-8 shrink-0 rounded border border-line"
                          />
                        ) : (
                          <div className="size-8 shrink-0 rounded border border-line bg-surface-3" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] text-ink">{game.name}</p>
                          <p className="text-[11px] text-ink-faint">
                            {formatPlaytime(game.playtimeMinutes)}
                            {game.lastPlayedAt ? ` · ${formatDate(game.lastPlayedAt)}` : ""}
                          </p>
                        </div>
                        <span className="tabular text-[11px] text-ink-dim">
                          {formatPercent(game.completionPercent)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  title="Nothing played yet"
                  description="Play a game, or refresh your library, and it will appear here."
                />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent unlocks</CardTitle>
              <CardDescription>
                Unlocks Seikai observed, with the time it saw them — not when the game awarded them.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {data && data.recentUnlocks.length > 0 ? (
                <ul className="space-y-2.5">
                  {data.recentUnlocks.map((unlock) => (
                    <li key={`${unlock.appid}-${unlock.apiName}`} className="flex items-center gap-3">
                      {unlock.iconUrl ? (
                        <img
                          src={unlock.iconUrl}
                          alt=""
                          width={32}
                          height={32}
                          loading="lazy"
                          className="size-8 shrink-0 rounded border border-line"
                        />
                      ) : (
                        <div className="size-8 shrink-0 rounded border border-line bg-surface-3" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] text-ink">{unlock.displayName}</p>
                        <p className="truncate text-[11px] text-ink-faint">{unlock.appName}</p>
                      </div>
                      <span className="shrink-0 text-[11px] text-ink-faint">
                        {formatDate(unlock.unlockedAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-6 text-center text-xs text-ink-dim">
                  No unlocks recorded yet. They appear after Seikai reads a game you have played.
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        <SystemStatusCard />
      </div>
    </Screen>
  );
}

function StatCard({
  label,
  value,
  hint,
  bar,
}: {
  label: string;
  value: string;
  hint?: string;
  bar?: number | null;
}) {
  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface-1/70 p-4">
      <p className="text-[10px] tracking-[0.14em] text-ink-faint uppercase">{label}</p>
      <p className="tabular mt-1.5 text-2xl font-semibold text-ink">{value}</p>
      {bar !== undefined ? <CompletionBar percent={bar} className="mt-3" /> : null}
      {hint ? <p className="mt-1.5 text-[11px] text-ink-faint">{hint}</p> : null}
    </div>
  );
}
