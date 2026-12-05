import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Crosshair, Loader2, PinOff, Save } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { CompletionBar } from "../../components/CompletionBar";
import { EmptyState } from "../../components/EmptyState";
import { Screen } from "../../components/Screen";
import { SafeImage } from "../../components/SafeImage";
import { Badge } from "../../components/ui/badge";
import { formatDate, formatPercent } from "../../lib/format";
import {
  listPinned,
  setAchievementNote,
  setManualCounter,
  unpinAchievement,
} from "../../services/app";
import type { PinnedAchievement } from "../../types/app";
import { ProvenanceBadge } from "../../components/ProvenanceBadge";
import { pushToast } from "../../stores/toasts";

export function HuntingScreen() {
  const pinned = useQuery({ queryKey: ["pinned"], queryFn: listPinned });

  const items = pinned.data ?? [];

  return (
    <Screen
      eyebrow="Track"
      title="Achievement Hunting"
      description="The achievements you are chasing, across every game. Seikai knows which are unlocked from Steam; anything else you track here is labelled manual and is never presented as verified."
    >
      {items.length === 0 ? (
        <EmptyState
          icon={Crosshair}
          title="Nothing pinned yet"
          description="Open a game, then use the pin button on an achievement you are working towards. Pinned achievements gather here with optional manual counters and notes."
        >
          <Link
            to="/library"
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-accent-bright"
          >
            Open your library
          </Link>
        </EmptyState>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <PinnedRow key={`${item.appid}-${item.apiName}`} item={item} />
          ))}
        </div>
      )}
    </Screen>
  );
}

function PinnedRow({ item }: { item: PinnedAchievement }) {
  const queryClient = useQueryClient();

  const [current, setCurrent] = useState(item.manualCurrent?.toString() ?? "");
  const [target, setTarget] = useState(item.manualTarget?.toString() ?? "");
  const [unit, setUnit] = useState(item.manualUnit ?? "");
  const [note, setNote] = useState(item.targetNote ?? "");

  const dirty =
    current !== (item.manualCurrent?.toString() ?? "") ||
    target !== (item.manualTarget?.toString() ?? "") ||
    unit !== (item.manualUnit ?? "") ||
    note !== (item.targetNote ?? "");

  const save = useMutation({
    mutationFn: async () => {
      const parsedCurrent = current.trim() === "" ? null : Number(current);
      const parsedTarget = target.trim() === "" ? null : Number(target);
      await setManualCounter(
        item.appid,
        item.apiName,
        Number.isFinite(parsedCurrent) ? parsedCurrent : null,
        Number.isFinite(parsedTarget) ? parsedTarget : null,
        unit.trim() === "" ? null : unit.trim(),
      );
      await setAchievementNote(item.appid, item.apiName, note.trim() === "" ? null : note.trim());
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["pinned"] });
    },
  });

  const remove = useMutation({
    mutationFn: () => unpinAchievement(item.appid, item.apiName),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["pinned"] });
      pushToast({ tone: "success", title: "Achievement unpinned" });
    },
  });

  const numericCurrent = Number(current);
  const numericTarget = Number(target);
  const manualPercent =
    Number.isFinite(numericCurrent) && Number.isFinite(numericTarget) && numericTarget > 0
      ? Math.min(100, (numericCurrent / numericTarget) * 100)
      : null;

  return (
    <article className="rounded-[var(--radius-card)] border border-line bg-surface-1/70 p-4">
      <div className="flex flex-wrap items-start gap-3">
        <SafeImage
          src={item.isUnlocked ? item.iconUrl : (item.iconGrayUrl ?? item.iconUrl)}
          className="size-10 shrink-0 rounded-md border border-line"
          fallbackClassName="rounded-md"
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="truncate text-[13px] font-medium text-ink">{item.displayName}</p>
            {item.isUnlocked ? <ProvenanceBadge source="steam" /> : null}
            {item.globalPercent !== null ? (
              <Badge tone="neutral">{item.globalPercent.toFixed(1)}% global</Badge>
            ) : null}
          </div>
          <p className="mt-0.5 text-[11px] text-ink-faint">
            <Link to={`/games/${item.appid}`} className="hover:text-ink hover:underline">
              {item.appName}
            </Link>
            {item.isUnlocked && item.unlockedAt ? ` · unlocked ${formatDate(item.unlockedAt)}` : ""}
          </p>
        </div>

        <button
          type="button"
          onClick={() => remove.mutate()}
          disabled={remove.isPending}
          aria-label={`Unpin ${item.displayName}`}
          title={`Remove ${item.displayName} from Achievement Hunting`}
          className="rounded-lg border border-line px-2 py-1.5 text-ink-faint transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-50"
        >
          <PinOff className="size-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <p className="text-[10px] tracking-[0.14em] text-ink-faint uppercase">Manual counter</p>
          <div className="mt-1.5 flex items-center gap-1.5">
            <input
              value={current}
              onChange={(event) => setCurrent(event.target.value)}
              inputMode="decimal"
              aria-label="Current value"
              placeholder="0"
              className="tabular w-16 rounded-md border border-line bg-surface-1 px-2 py-1.5 text-center text-xs text-ink focus:border-accent/60 focus:outline-none"
            />
            <span className="text-[11px] text-ink-faint">/</span>
            <input
              value={target}
              onChange={(event) => setTarget(event.target.value)}
              inputMode="decimal"
              aria-label="Target value"
              placeholder="target"
              className="tabular w-16 rounded-md border border-line bg-surface-1 px-2 py-1.5 text-center text-xs text-ink focus:border-accent/60 focus:outline-none"
            />
            <input
              value={unit}
              onChange={(event) => setUnit(event.target.value)}
              aria-label="Unit"
              placeholder="unit"
              className="w-20 rounded-md border border-line bg-surface-1 px-2 py-1.5 text-xs text-ink focus:border-accent/60 focus:outline-none"
            />
          </div>

          {manualPercent !== null ? (
            <div className="mt-2">
              <CompletionBar percent={manualPercent} />
              <p className="mt-1 text-[10px] text-ink-faint">
                {formatPercent(manualPercent)} · manual, not verified by Steam
              </p>
            </div>
          ) : (
            <p className="mt-1.5 text-[10px] text-ink-faint">
              No counter available from Steam for this achievement.
            </p>
          )}
        </div>

        <div>
          <p className="text-[10px] tracking-[0.14em] text-ink-faint uppercase">Note</p>
          <input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="How you plan to get it"
            aria-label="Note"
            className="mt-1.5 w-full rounded-md border border-line bg-surface-1 px-2.5 py-1.5 text-xs text-ink placeholder:text-ink-faint/70 focus:border-accent/60 focus:outline-none"
          />
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => save.mutate()}
          disabled={!dirty || save.isPending}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-2.5 py-1 text-[11px] text-ink transition-colors hover:bg-surface-2 disabled:opacity-40"
        >
          {save.isPending ? (
            <Loader2 className="size-3 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="size-3" aria-hidden="true" />
          )}
          Save
        </button>
        {save.error ? (
          <span className="text-[11px] text-danger">Could not save that counter.</span>
        ) : null}
      </div>
    </article>
  );
}
