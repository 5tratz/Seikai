import { useQuery } from "@tanstack/react-query";
import { Clock, History as HistoryIcon, Trophy } from "lucide-react";

import { EmptyState } from "../../components/EmptyState";
import { ErrorPanel } from "../../components/ErrorPanel";
import { Screen } from "../../components/Screen";
import { formatDate, formatRelative } from "../../lib/format";
import { describeError } from "../../services/system";
import { getHistory } from "../../services/app";
import type { HistoryEntry } from "../../types/app";

function groupByDay(entries: HistoryEntry[]): { day: string; items: HistoryEntry[] }[] {
  const groups = new Map<string, HistoryEntry[]>();
  for (const entry of entries) {
    const day = formatDate(entry.occurredAt);
    const bucket = groups.get(day);
    if (bucket) {
      bucket.push(entry);
    } else {
      groups.set(day, [entry]);
    }
  }
  return [...groups.entries()].map(([day, items]) => ({ day, items }));
}

export function HistoryScreen() {
  const history = useQuery({ queryKey: ["history"], queryFn: () => getHistory(80) });
  const entries = history.data ?? [];
  const groups = groupByDay(entries);

  return (
    <Screen
      eyebrow="Complete"
      title="History"
      description="Unlocks and sessions as Seikai observed them. Steam reports that an achievement is unlocked, not when the game awarded it, so the timestamp is when this app noticed."
    >
      {history.error ? (
        <ErrorPanel message={describeError(history.error)} onRetry={() => void history.refetch()} />
      ) : null}

      {entries.length === 0 ? (
        <EmptyState
          icon={HistoryIcon}
          title="Nothing recorded yet"
          description="Unlocks appear here once Seikai observes them — either when you open a game and refresh, or while live tracking is running."
        />
      ) : (
        <div className="space-y-6">
          {groups.map((group) => (
            <section key={group.day}>
              <h2 className="mb-2 text-[10px] font-semibold tracking-[0.16em] text-ink-faint uppercase">
                {group.day}
              </h2>
              <div className="divide-y divide-line rounded-[var(--radius-card)] border border-line bg-surface-1/50 px-4">
                {group.items.map((entry, index) => (
                  <div key={`${entry.kind}-${entry.appid}-${entry.occurredAt}-${index}`} className="flex items-center gap-3 py-2.5">
                    {entry.kind === "unlock" ? (
                      entry.iconUrl ? (
                        <img
                          src={entry.iconUrl}
                          alt=""
                          width={28}
                          height={28}
                          loading="lazy"
                          className="size-7 shrink-0 rounded border border-line"
                        />
                      ) : (
                        <Trophy className="size-4 shrink-0 text-verified" aria-hidden="true" />
                      )
                    ) : (
                      <Clock className="size-4 shrink-0 text-ink-faint" aria-hidden="true" />
                    )}

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] text-ink">{entry.title}</p>
                      <p className="truncate text-[11px] text-ink-faint">{entry.appName}</p>
                    </div>

                    <span className="shrink-0 text-[10px] text-ink-faint">
                      {entry.detail ?? formatRelative(entry.occurredAt)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </Screen>
  );
}
