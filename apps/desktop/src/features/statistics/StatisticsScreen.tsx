import { useQuery } from "@tanstack/react-query";
import { BarChart3 } from "lucide-react";

import { CompletionBar } from "../../components/CompletionBar";
import { EmptyState } from "../../components/EmptyState";
import { ErrorPanel } from "../../components/ErrorPanel";
import { Screen } from "../../components/Screen";
import { formatCount, formatPercent, formatPlaytime, formatShortDate } from "../../lib/format";
import { describeError } from "../../services/system";
import { getStatistics } from "../../services/app";

export function StatisticsScreen() {
  const statistics = useQuery({ queryKey: ["statistics"], queryFn: getStatistics });
  const data = statistics.data;

  const maxBucket = Math.max(1, ...(data?.distribution.map((bucket) => bucket.count) ?? [1]));
  const maxWeek = Math.max(1, ...(data?.unlocksByWeek.map((week) => week.count) ?? [1]));
  const maxPlaytime = Math.max(1, ...(data?.topPlaytime.map((game) => game.minutes) ?? [1]));

  return (
    <Screen
      eyebrow="Complete"
      title="Statistics"
      description="Computed from games whose achievement lists Seikai has read. Games it has not read are excluded rather than counted as zero, so the numbers stay honest."
    >
      {statistics.error ? (
        <ErrorPanel
          message={describeError(statistics.error)}
          onRetry={() => void statistics.refetch()}
        />
      ) : null}

      {!data && !statistics.isPending ? (
        <EmptyState
          icon={BarChart3}
          title="No statistics yet"
          description="Read a game's achievements and this page fills in: completion distribution, rarest unlocks, playtime and weekly activity."
        />
      ) : null}

      {data ? (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Metric label="Games owned" value={formatCount(data.gamesOwned)} />
            <Metric
              label="Games measured"
              value={formatCount(data.gamesTracked)}
              hint="achievement lists read"
            />
            <Metric
              label="Achievements"
              value={`${formatCount(data.achievementsUnlocked)} / ${formatCount(data.achievementsTotal)}`}
              hint={formatPercent(data.completionPercent)}
              bar={data.completionPercent}
            />
            <Metric label="Perfect games" value={formatCount(data.gamesPerfect)} hint="100%" />
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-[var(--radius-card)] border border-line bg-surface-1/60 p-5">
              <h2 className="text-sm font-medium text-ink">Completion distribution</h2>
              <p className="mt-1 text-[11px] text-ink-faint">
                How many games sit in each completion band.
              </p>
              <ul className="mt-4 space-y-2.5">
                {data.distribution.map((bucket) => (
                  <li key={bucket.label} className="flex items-center gap-3">
                    <span className="tabular w-16 shrink-0 text-[11px] text-ink-dim">
                      {bucket.label}
                    </span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-3">
                      <div
                        className="h-full rounded-full bg-accent/80"
                        style={{ width: `${(bucket.count / maxBucket) * 100}%` }}
                      />
                    </div>
                    <span className="tabular w-8 shrink-0 text-right text-[11px] text-ink-faint">
                      {bucket.count}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-[var(--radius-card)] border border-line bg-surface-1/60 p-5">
              <h2 className="text-sm font-medium text-ink">Unlocks by week</h2>
              <p className="mt-1 text-[11px] text-ink-faint">
                Last 12 weeks, based on when Seikai observed the unlock.
              </p>
              {data.unlocksByWeek.length > 0 ? (
                <div className="mt-4 flex h-32 items-end gap-1.5">
                  {data.unlocksByWeek.map((week) => (
                    <div
                      key={week.weekStart}
                      className="flex min-w-0 flex-1 flex-col items-center gap-1"
                    >
                      <div
                        className="w-full rounded-t bg-accent/70"
                        style={{ height: `${Math.max(3, (week.count / maxWeek) * 100)}%` }}
                        title={`${week.count} unlocks`}
                      />
                      <span className="text-[9px] text-ink-faint">
                        {formatShortDate(week.weekStart)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-6 text-xs text-ink-dim">
                  No unlocks recorded yet. They are logged as Seikai observes them.
                </p>
              )}
            </div>
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-[var(--radius-card)] border border-line bg-surface-1/60 p-5">
              <h2 className="text-sm font-medium text-ink">Rarest unlocks</h2>
              <p className="mt-1 text-[11px] text-ink-faint">
                Lowest global unlock percentage among your unlocked achievements.
              </p>
              {data.rarest.length > 0 ? (
                <ul className="mt-3 space-y-2">
                  {data.rarest.map((entry) => (
                    <li key={`${entry.appid}-${entry.apiName}`} className="flex items-center gap-2.5">
                      {entry.iconUrl ? (
                        <img
                          src={entry.iconUrl}
                          alt=""
                          width={28}
                          height={28}
                          loading="lazy"
                          className="size-7 shrink-0 rounded border border-line"
                        />
                      ) : (
                        <div className="size-7 shrink-0 rounded border border-line bg-surface-3" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12px] text-ink">{entry.displayName}</p>
                        <p className="truncate text-[10px] text-ink-faint">{entry.appName}</p>
                      </div>
                      <span className="tabular shrink-0 text-[11px] text-ink-dim">
                        {entry.globalPercent.toFixed(1)}%
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-xs text-ink-dim">
                  Unlock an achievement with rarity data to see it here.
                </p>
              )}
            </div>

            <div className="rounded-[var(--radius-card)] border border-line bg-surface-1/60 p-5">
              <h2 className="text-sm font-medium text-ink">Most played</h2>
              <p className="mt-1 text-[11px] text-ink-faint">Total playtime from Steam.</p>
              {data.topPlaytime.length > 0 ? (
                <ul className="mt-3 space-y-2.5">
                  {data.topPlaytime.map((game) => (
                    <li key={game.appid} className="flex items-center gap-3">
                      <span className="w-40 shrink-0 truncate text-[11px] text-ink-dim" title={game.name}>
                        {game.name}
                      </span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-3">
                        <div
                          className="h-full rounded-full bg-accent/60"
                          style={{ width: `${(game.minutes / maxPlaytime) * 100}%` }}
                        />
                      </div>
                      <span className="tabular w-16 shrink-0 text-right text-[10px] text-ink-faint">
                        {formatPlaytime(game.minutes)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-xs text-ink-dim">Refresh your library to see playtime.</p>
              )}
            </div>
          </section>
        </>
      ) : null}
    </Screen>
  );
}

function Metric({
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
