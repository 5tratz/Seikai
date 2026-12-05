import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, Clock, Gamepad2 } from "lucide-react";

import { EmptyState } from "../../components/EmptyState";
import { ErrorPanel } from "../../components/ErrorPanel";
import { Screen } from "../../components/Screen";
import { Select } from "../../components/ui/select";
import { Badge } from "../../components/ui/badge";
import { Toggle } from "../../components/ui/toggle";
import { formatDate, formatPlaytime, formatRelative } from "../../lib/format";
import { describeError } from "../../services/system";
import { pushToast } from "../../stores/toasts";
import {
  getSessions,
  getTodayPlaytime,
  getTrackingState,
  setNotifyUnlocks,
  setPollSeconds,
  setTrackingEnabled,
} from "../../services/app";
import { getOverlayVisible, setOverlayVisible } from "../../services/overlay";

const POLL_OPTIONS = [
  { value: 60, label: "Every minute" },
  { value: 120, label: "Every 2 minutes" },
  { value: 300, label: "Every 5 minutes" },
];

export function LiveTrackingScreen() {
  const queryClient = useQueryClient();

  const tracking = useQuery({
    queryKey: ["tracking", "state"],
    queryFn: getTrackingState,
    refetchInterval: 10_000,
  });

  const sessions = useQuery({
    queryKey: ["sessions"],
    queryFn: () => getSessions(25),
  });

  const today = useQuery({
    queryKey: ["tracking", "today"],
    queryFn: getTodayPlaytime,
    refetchInterval: 60_000,
  });

  const update = useMutation({
    mutationFn: async (action: () => Promise<unknown>) => action(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["tracking"] });
    },
  });

  const overlay = useQuery({ queryKey: ["overlay"], queryFn: getOverlayVisible });

  const toggleOverlay = useMutation({
    mutationFn: (visible: boolean) => setOverlayVisible(visible),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["overlay"] });
      await queryClient.invalidateQueries({ queryKey: ["overlay-prefs"] });
    },
  });

  const state = tracking.data;

  return (
    <Screen
      eyebrow="Track"
      title="Live Tracking"
      description="Seikai watches which game Steam reports as running, keeps a session record, and refreshes unlock state on a slow cadence so your API quota lasts. It never injects into a game or reads its memory."
    >
      {tracking.error ? (
        <ErrorPanel message={describeError(tracking.error)} onRetry={() => void tracking.refetch()} />
      ) : null}

      <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
        <div className="rounded-[var(--radius-card)] border border-line bg-surface-1/70 p-5">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className={
                state?.current
                  ? "size-2 animate-pulse rounded-full bg-verified"
                  : "size-2 rounded-full bg-ink-faint/40"
              }
            />
            <p className="text-[10px] tracking-[0.14em] text-ink-faint uppercase">
              {state?.current ? "Tracking now" : "Idle"}
            </p>
          </div>

          {state?.current ? (
            <>
              <p className="mt-2 text-lg font-semibold text-ink">{state.current.name}</p>
              <p className="mt-1 text-xs text-ink-dim">
                Session started {formatRelative(state.current.startedAt)} · AppID{" "}
                <span className="font-mono">{state.current.appid}</span>
              </p>
              <p className="mt-3 text-[11px] leading-relaxed text-ink-faint">
                Unlock state is refreshed {POLL_OPTIONS.find((option) => option.value === state.pollSeconds)?.label.toLowerCase() ?? `every ${state.pollSeconds}s`}.
                Unlocks appear in History and, if enabled, as a Windows notification.
              </p>
            </>
          ) : (
            <>
              <p className="mt-2 text-lg font-semibold text-ink">No game detected</p>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-ink-dim">
                Start a game through Steam and it will appear here within a few seconds. Detection
                reads the app id Steam publishes for the running game - undocumented behaviour, so if
                it misses a title, that is why.
              </p>
            </>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Badge tone="neutral">
              <Clock className="size-3" aria-hidden="true" />
              Today: {formatPlaytime(today.data ?? 0)}
            </Badge>
            {state ? <Badge tone="neutral">{state.enabled ? "Enabled" : "Paused"}</Badge> : null}
          </div>
        </div>

        <div className="rounded-[var(--radius-card)] border border-line bg-surface-1/50 px-4 py-3">
          <p className="text-[10px] tracking-[0.14em] text-ink-faint uppercase">Preferences</p>

          <Toggle
            label="Track running games"
            description="Opens a session when a Steam game starts and closes it when it exits."
            checked={state?.enabled ?? true}
            disabled={!state || update.isPending}
            onChange={(next) => {
              update.mutate(() => setTrackingEnabled(next));
              pushToast({ tone: "success", title: `Tracking ${next ? "enabled" : "disabled"}` });
            }}
          />

          <Toggle
            label="Notify on unlock"
            description="Windows notification when a new achievement is observed while tracking."
            checked={state?.notifyUnlocks ?? true}
            disabled={!state || update.isPending}
            onChange={(next) => {
              update.mutate(() => setNotifyUnlocks(next));
              pushToast({ tone: "success", title: `Unlock notifications ${next ? "on" : "off"}` });
            }}
          />

          <Toggle
            label="Show overlay"
            description="Compact always-on-top panel with your pinned achievements. Works over borderless-windowed games; exclusive fullscreen will hide it."
            checked={overlay.data ?? false}
            disabled={overlay.isPending || toggleOverlay.isPending}
            onChange={(next) => {
                toggleOverlay.mutate(next);
                pushToast({ tone: "success", title: next ? "Overlay shown" : "Overlay hidden" });
              }}
          />

          <div className="flex items-center justify-between gap-3 border-t border-line py-2.5">
            <div className="min-w-0">
              <p className="text-[13px] text-ink">Refresh unlock state</p>
              <p className="mt-0.5 text-[11px] text-ink-faint">
                One Steam request per interval, only while a game runs.
              </p>
            </div>
            <Select
              value={String(state?.pollSeconds ?? 120)}
              options={POLL_OPTIONS.map((option) => ({
                value: String(option.value),
                label: option.label,
              }))}
              onChange={(next) => {
                update.mutate(() => setPollSeconds(Number(next)));
                const label = POLL_OPTIONS.find((option) => String(option.value) === next)?.label;
                pushToast({ tone: "success", title: `Refresh interval ${label?.toLowerCase() ?? "updated"}` });
              }}
              ariaLabel="Unlock refresh interval"
              align="end"
              className="w-[148px]"
            />
          </div>
        </div>
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-medium text-ink">Recent sessions</h2>
          <span className="tabular text-[11px] text-ink-faint">{sessions.data?.length ?? 0}</span>
        </div>

        {sessions.data && sessions.data.length > 0 ? (
          <div className="divide-y divide-line rounded-[var(--radius-card)] border border-line bg-surface-1/50 px-4">
            {sessions.data.map((session) => (
              <div key={session.id} className="flex items-center gap-3 py-2.5">
                <Gamepad2 className="size-4 shrink-0 text-ink-faint" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] text-ink">{session.gameName}</p>
                  <p className="text-[11px] text-ink-faint">
                    {formatDate(session.startedAt)} · {session.detectionSource.replace("_", " ")}
                  </p>
                </div>
                <span className="tabular shrink-0 text-[11px] text-ink-dim">
                  {session.durationSec === null
                    ? "in progress"
                    : formatPlaytime(Math.round(session.durationSec / 60))}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Activity}
            title="No sessions recorded yet"
            description="Launch a Steam game while Seikai is running and the session will appear here."
          />
        )}
      </section>
    </Screen>
  );
}
