import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { BarChart3, CalendarDays, Flame, Trophy, Zap } from "lucide-react";
import { useMemo, useState } from "react";

import { EmptyState } from "../../components/EmptyState";
import { ErrorPanel } from "../../components/ErrorPanel";
import { SafeImage } from "../../components/SafeImage";
import { Screen } from "../../components/Screen";
import {
  formatCount,
  formatDuration,
  formatPercent,
  formatPlaytimeHours,
  localDay,
  parseLocalDay,
  todayLocalDay,
} from "../../lib/format";
import { describeError } from "../../services/system";
import { getActivity, getStatistics } from "../../services/app";
import type { ActivityRange, DayActivity } from "../../types/app";

const RANGES: { value: ActivityRange; label: string }[] = [
  { value: "7d", label: "This week" },
  { value: "30d", label: "30 days" },
  { value: "365d", label: "This year" },
  { value: "all", label: "All time" },
];

const HEATMAP_DAYS = 182;

function dayLabel(day: string): string {
  return parseLocalDay(day).toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

/** Builds a dense day series so gaps render as zero rather than being skipped. */
function buildSeries(daily: DayActivity[], rangeDays: number): { day: string; minutes: number }[] {
  const byDay = new Map(daily.map((entry) => [entry.day, entry.minutes]));
  const end = todayLocalDay();

  let start: string;
  if (rangeDays > 0) {
    const cursor = parseLocalDay(end);
    cursor.setDate(cursor.getDate() - (rangeDays - 1));
    start = localDay(cursor);
  } else {
    start = daily[0]?.day ?? end;
  }

  const points: { day: string; minutes: number }[] = [];
  const cursor = parseLocalDay(start);
  const limit = parseLocalDay(end);

  while (cursor.getTime() <= limit.getTime() && points.length < 800) {
    const key = localDay(cursor);
    points.push({ day: key, minutes: byDay.get(key) ?? 0 });
    cursor.setDate(cursor.getDate() + 1);
  }

  return points;
}

/** Keeps the chart readable for year and all-time ranges. */
function downsample(
  points: { day: string; minutes: number }[],
  maxPoints = 60,
): { day: string; minutes: number }[] {
  if (points.length <= maxPoints) {
    return points;
  }
  const size = Math.ceil(points.length / maxPoints);
  const result: { day: string; minutes: number }[] = [];

  for (let index = 0; index < points.length; index += size) {
    const slice = points.slice(index, index + size);
    const first = slice[0];
    if (!first) continue;
    result.push({
      day: first.day,
      minutes: slice.reduce((total, item) => total + item.minutes, 0),
    });
  }

  return result;
}

export function StatisticsScreen() {
  const [range, setRange] = useState<ActivityRange>("30d");

  const activity = useQuery({
    queryKey: ["activity", range],
    queryFn: () => getActivity(range),
    // Keep the previous range on screen while the new one loads, so switching
    // ranges never blanks the cards and shifts the layout.
    placeholderData: keepPreviousData,
  });

  const statistics = useQuery({ queryKey: ["statistics"], queryFn: getStatistics });

  // The heatmap always covers six months, so it cannot use the range-filtered
  // query or switching to "This week" would blank eleven twelfths of the grid.
  const heatmap = useQuery({
    queryKey: ["activity", "365d"],
    queryFn: () => getActivity("365d"),
    staleTime: 60_000,
  });

  const data = activity.data;
  const sinceLabel = data?.since
    ? parseLocalDay(data.since).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : null;
  const series = useMemo(
    () => downsample(buildSeries(data?.daily ?? [], data?.rangeDays ?? 0)),
    [data],
  );

  const hasSessions = (data?.sessions ?? 0) > 0;
  const rarest = statistics.data?.rarest ?? [];
  const topPlaytime = statistics.data?.topPlaytime ?? [];
  const maxTopMinutes = Math.max(1, topPlaytime[0]?.minutes ?? 1);

  return (
    <Screen
      eyebrow="Complete"
      title="Statistics"
      description="Play activity and completion, built from sessions Seikai recorded and achievement lists it has read. Steam keeps no playtime history, so nothing before installation is implied."
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {RANGES.map((option) => {
          const active = range === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => setRange(option.value)}
              aria-pressed={active}
              className={
                active
                  ? "rounded-full border border-accent/40 bg-accent-soft px-3 py-1 text-[11px] font-medium text-accent-bright"
                  : "rounded-full border border-line px-3 py-1 text-[11px] text-ink-dim transition-colors hover:bg-surface-2 hover:text-ink"
              }
            >
              {option.label}
            </button>
          );
        })}
        {sinceLabel ? (
          <div className="ml-auto flex items-center gap-2 rounded-xl border border-line bg-surface-1/50 px-3 py-1.5">
            <CalendarDays className="size-3.5 text-ink-faint" aria-hidden="true" />
            <span className="text-[10px] text-ink-faint">Tracking since</span>
            <span className="text-[11px] font-medium text-ink">{sinceLabel}</span>
          </div>
        ) : null}
      </div>

      {activity.error ? (
        <ErrorPanel message={describeError(activity.error)} onRetry={() => void activity.refetch()} />
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          icon={Zap}
          label="Playtime"
          value={formatDuration(data?.totalMinutes ?? 0)}
          hint={data?.mostPlayed ? `Top: ${data.mostPlayed.name}` : "No sessions yet"}
        />
        <Kpi
          icon={BarChart3}
          label="Games played"
          value={formatCount(data?.gamesPlayed ?? 0)}
          hint={`${formatCount(data?.sessions ?? 0)} sessions`}
        />
        <Kpi
          icon={Trophy}
          label="Achievements"
          value={formatCount(data?.achievementsUnlocked ?? 0)}
          hint="unlocked in range"
        />
        <Kpi
          icon={Flame}
          label="Perfect games"
          value={formatCount(statistics.data?.gamesPerfect ?? 0)}
          hint={formatPercent(statistics.data?.completionPercent ?? null)}
        />
      </section>

      <section className="rounded-[var(--radius-card)] border border-line bg-surface-1/60 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-medium text-ink">Play activity</h2>
          <span className="tabular text-[11px] text-ink-faint">
            {formatDuration(data?.totalMinutes ?? 0)} in range
          </span>
        </div>

        {hasSessions ? (
          <div className="h-[212px]">
            <PlayActivityChart points={series} />
            <div className="mt-1 flex h-4 justify-between text-[9px] text-ink-faint">
              <span>{series[0] ? dayLabel(series[0].day) : ""}</span>
              <span>{series.length > 2 ? dayLabel(series[Math.floor(series.length / 2)]!.day) : ""}</span>
              <span>{series.at(-1) ? dayLabel(series.at(-1)!.day) : ""}</span>
            </div>
          </div>
        ) : (
          <p className="flex h-[212px] items-center justify-center text-center text-xs text-ink-dim">
            No sessions recorded in this range. Start a Steam game while Seikai is running.
          </p>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-[var(--radius-card)] border border-line bg-surface-1/60 p-5">
          <h2 className="text-sm font-medium text-ink">Streaks</h2>
          <p className="mt-1 text-[11px] text-ink-faint">Consecutive days with at least one session.</p>

          <div className="mt-4 flex items-end gap-6">
            <div>
              <p className="tabular text-3xl font-semibold text-ink">
                {formatCount(data?.streaks.current ?? 0)}
              </p>
              <p className="mt-1 text-[10px] tracking-[0.12em] text-ink-faint uppercase">Current</p>
            </div>
            <div>
              <p className="tabular text-xl font-semibold text-ink-dim">
                {formatCount(data?.streaks.longest ?? 0)}
              </p>
              <p className="mt-1 text-[10px] tracking-[0.12em] text-ink-faint uppercase">Longest</p>
            </div>
            <div className="ml-auto text-right">
              <p className="text-[11px] text-ink-dim">
                {data?.streaks.lastActiveDay ?? "No activity yet"}
              </p>
              <p className="mt-1 text-[10px] text-ink-faint">Last active day</p>
            </div>
          </div>
        </section>

        <section className="rounded-[var(--radius-card)] border border-line bg-surface-1/60 p-5">
          <h2 className="text-sm font-medium text-ink">Mastery tiers</h2>
          <p className="mt-1 text-[11px] text-ink-faint">
            Games grouped by completion of the achievement lists Seikai has read.
          </p>

          <ul className="mt-4 grid grid-cols-5 gap-2">
            {(data?.tiers ?? []).map((tier) => (
              <li key={tier.label} className="text-center">
                <div className="mx-auto flex size-9 items-center justify-center rounded-lg border border-line bg-surface-2/60">
                  <Trophy className={`size-4 ${tierColour(tier.label)}`} aria-hidden="true" />
                </div>
                <p className="tabular mt-1.5 text-sm font-semibold text-ink">{tier.count}</p>
                <p className="text-[9px] text-ink-faint">{tier.label}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="rounded-[var(--radius-card)] border border-line bg-surface-1/60 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-sm font-medium text-ink">Activity</h2>
            <p className="mt-1 text-[11px] text-ink-faint">
              One square per day; brighter means more playtime that day.
            </p>
          </div>
          <span className="text-[10px] text-ink-faint">Last 6 months</span>
        </div>
        <ActivityHeatmap daily={heatmap.data?.daily ?? []} />
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-[var(--radius-card)] border border-line bg-surface-1/60 p-5">
          <h2 className="text-sm font-medium text-ink">Rarest unlocks</h2>
          <p className="mt-1 text-[11px] text-ink-faint">
            Lowest global unlock percentage among your unlocked achievements.
          </p>
          {rarest.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {rarest.map((entry) => (
                <li key={`${entry.appid}-${entry.apiName}`} className="flex items-center gap-2.5">
                  <SafeImage
                    src={entry.iconUrl}
                    className="size-7 shrink-0 rounded border border-line"
                    fallbackClassName="rounded"
                  />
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
            <EmptyState
              icon={Trophy}
              title="Nothing to rank yet"
              description="Unlock an achievement with rarity data and it appears here."
            />
          )}
        </section>

        <section className="rounded-[var(--radius-card)] border border-line bg-surface-1/60 p-5">
          <h2 className="text-sm font-medium text-ink">Most played</h2>
          <p className="mt-1 text-[11px] text-ink-faint">Total playtime reported by Steam.</p>
          {topPlaytime.length > 0 ? (
            <ul className="mt-3 space-y-2.5">
              {topPlaytime.map((game) => (
                <li key={game.appid} className="flex items-center gap-3">
                  <span
                    className="w-36 shrink-0 truncate text-[11px] text-ink-dim"
                    title={game.name}
                  >
                    {game.name}
                  </span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-3">
                    <div
                      className="h-full rounded-full bg-accent/60"
                      style={{
                        width: `${Math.max(2, (game.minutes / maxTopMinutes) * 100)}%`,
                      }}
                    />
                  </div>
                  <span className="tabular w-16 shrink-0 text-right text-[10px] text-ink-faint">
                    {formatPlaytimeHours(game.minutes)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-xs text-ink-dim">Refresh your library to see playtime.</p>
          )}
        </section>
      </div>
    </Screen>
  );
}

function tierColour(label: string): string {
  switch (label) {
    case "Diamond":
      return "text-estimate";
    case "Platinum":
      return "text-ink-dim";
    case "Gold":
      return "text-manual";
    case "Silver":
      return "text-ink-faint";
    default:
      return "text-[#d08b5b]";
  }
}

function Kpi({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Trophy;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="rounded-[var(--radius-card)] border border-line bg-surface-1/70 p-4">
      <div className="flex items-center gap-2">
        <Icon className="size-3.5 text-accent-bright" aria-hidden="true" />
        <p className="text-[10px] tracking-[0.14em] text-ink-faint uppercase">{label}</p>
      </div>
      <p className="tabular mt-2 min-h-[28px] truncate text-xl font-semibold text-ink">{value}</p>
      <p className="mt-1 h-3 truncate text-[10px] text-ink-faint">{hint}</p>
    </div>
  );
}

function PlayActivityChart({ points }: { points: { day: string; minutes: number }[] }) {
  const width = 720;
  const height = 176;
  const padX = 4;
  const padY = 14;
  const max = Math.max(1, ...points.map((point) => point.minutes));

  const x = (index: number) => padX + (index * (width - padX * 2)) / Math.max(1, points.length - 1);
  const y = (value: number) => height - padY - (value / max) * (height - padY * 2);

  const line = points
    .map((point, index) => `${index === 0 ? "M" : "L"}${x(index).toFixed(2)},${y(point.minutes).toFixed(2)}`)
    .join(" ");

  const area = points.length
    ? `${line} L${x(points.length - 1).toFixed(2)},${height - padY} L${x(0).toFixed(2)},${height - padY} Z`
    : "";

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="mt-3 h-44 w-full"
      preserveAspectRatio="none"
      role="img"
      aria-label="Play activity over time"
    >
      <defs>
        <linearGradient id="activity-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#a78bfa" stopOpacity="0" />
        </linearGradient>
      </defs>

      {[0.25, 0.5, 0.75].map((fraction) => (
        <line
          key={fraction}
          x1={0}
          x2={width}
          y1={height - padY - fraction * (height - padY * 2)}
          y2={height - padY - fraction * (height - padY * 2)}
          stroke="rgba(255,255,255,0.05)"
          strokeWidth={1}
        />
      ))}

      <path d={area} fill="url(#activity-fill)" />
      <path
        d={line}
        fill="none"
        stroke="#a78bfa"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function ActivityHeatmap({ daily }: { daily: DayActivity[] }) {
  const byDay = new Map(daily.map((entry) => [entry.day, entry.minutes]));
  const end = parseLocalDay(todayLocalDay());
  const start = new Date(end);
  start.setDate(start.getDate() - (HEATMAP_DAYS - 1));

  // 182 days divides evenly into 26 columns of 7, so the grid is a clean
  // rectangle instead of a ragged calendar edge.
  const weeks: { day: string; minutes: number }[][] = [];
  let column: { day: string; minutes: number }[] = [];

  for (let index = 0; index < HEATMAP_DAYS; index += 1) {
    const cursor = new Date(start);
    cursor.setDate(start.getDate() + index);
    const day = localDay(cursor);
    column.push({ day, minutes: byDay.get(day) ?? 0 });

    if (column.length === 7) {
      weeks.push(column);
      column = [];
    }
  }

  if (column.length > 0) {
    weeks.push(column);
  }

  const levelColour = (minutes: number) => {
    if (minutes <= 0) return "bg-surface-2/50";
    if (minutes < 120) return "bg-accent/25";
    if (minutes < 240) return "bg-accent/45";
    if (minutes < 480) return "bg-accent/70";
    return "bg-accent-bright";
  };

  return (
    <div className="mt-4">
      <div
        className="grid w-full gap-1"
        style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))` }}
      >
        {weeks.map((week, weekIndex) => (
          <div key={weekIndex} className="flex flex-col gap-1">
            {week.map((cell) => (
              <div
                key={cell.day}
                title={`${cell.day}: ${formatDuration(cell.minutes)}`}
                className={`aspect-square w-full rounded-[4px] ${levelColour(cell.minutes)}`}
              />
            ))}
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center gap-3 text-[9px] text-ink-faint">
        <span>Less</span>
        {[0, 60, 180, 300, 600].map((minutes) => (
          <span key={minutes} className={`size-3 rounded-[3px] ${levelColour(minutes)}`} />
        ))}
        <span>More</span>
      </div>
    </div>
  );
}
