import { Pin, PinOff } from "lucide-react";

import { cn } from "../../lib/cn";
import { formatDate, RARITY_LABEL } from "../../lib/format";
import type { Achievement } from "../../types/steam";
import { CompletionBar } from "../../components/CompletionBar";
import { ProvenanceBadge } from "../../components/ProvenanceBadge";
import { Badge } from "../../components/ui/badge";

/** A value read from a game's own save file. */
export interface LocalProgressView {
  current: number;
  target: number;
  unit: string | null;
}

export interface AchievementRowProps {
  achievement: Achievement;
  pinned?: boolean;
  onTogglePin?: (apiName: string) => void;
  pinPending?: boolean;
  progress?: LocalProgressView;
}

export function AchievementRow({
  achievement,
  pinned = false,
  onTogglePin,
  pinPending = false,
  progress,
}: AchievementRowProps) {
  const locked = !achievement.isUnlocked;
  const hideDescription = achievement.isHidden && locked;
  const icon = locked
    ? (achievement.iconGrayUrl ?? achievement.iconUrl)
    : (achievement.iconUrl ?? achievement.iconGrayUrl);

  return (
    <li className="flex gap-3 py-3">
      {icon ? (
        <img
          src={icon}
          alt=""
          width={40}
          height={40}
          loading="lazy"
          className={cn(
            "size-10 shrink-0 rounded-md border border-line object-cover",
            locked && "grayscale",
          )}
        />
      ) : (
        <div className="size-10 shrink-0 rounded-md border border-line bg-surface-3" />
      )}

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <p
            className={cn(
              "truncate text-[13px] font-medium",
              locked ? "text-ink-dim" : "text-ink",
            )}
          >
            {achievement.displayName || achievement.apiName}
          </p>
          {achievement.isHidden ? <Badge tone="neutral">Hidden</Badge> : null}
          {achievement.isUnlocked ? <ProvenanceBadge source="steam" /> : null}
        </div>
        <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-ink-dim">
          {hideDescription
            ? "Hidden until unlocked."
            : achievement.description || "No description supplied."}
        </p>

        {progress ? (
          <div className="mt-1.5 max-w-xs">
            <CompletionBar
              percent={Math.min(
                100,
                progress.target > 0 ? (progress.current / progress.target) * 100 : 0,
              )}
              className="h-1"
            />
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <ProvenanceBadge source="local" />
              <span className="tabular text-[10px] text-ink-faint">
                {Math.round(progress.current)} / {Math.round(progress.target)}
                {progress.unit ? ` ${progress.unit}` : ""}
              </span>
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex shrink-0 items-start gap-2">
        <div className="text-right">
          <p className="tabular text-[11px] text-ink-dim">
            {achievement.globalPercent === null
              ? "—"
              : `${achievement.globalPercent.toFixed(1)}%`}
          </p>
          <p className="text-[10px] text-ink-faint">
            {achievement.rarity ? RARITY_LABEL[achievement.rarity] : "global"}
          </p>
          <p className="mt-0.5 text-[10px] text-ink-faint">
            {achievement.isUnlocked ? formatDate(achievement.unlockedAt) : "Locked"}
          </p>
        </div>

        {onTogglePin ? (
          <button
            type="button"
            onClick={() => onTogglePin(achievement.apiName)}
            disabled={pinPending}
            aria-pressed={pinned}
            aria-label={`${pinned ? "Unpin" : "Pin"} ${achievement.displayName || achievement.apiName}`}
            className={cn(
              "rounded-md border p-1.5 transition-colors disabled:opacity-40",
              pinned
                ? "border-accent/40 bg-accent-soft text-accent-bright"
                : "border-line text-ink-faint hover:bg-surface-2 hover:text-ink",
            )}
          >
            {pinned ? (
              <PinOff className="size-3.5" aria-hidden="true" />
            ) : (
              <Pin className="size-3.5" aria-hidden="true" />
            )}
          </button>
        ) : null}
      </div>
    </li>
  );
}

export interface AchievementListProps {
  achievements: Achievement[];
  pinnedSet?: Set<string>;
  onTogglePin?: (apiName: string) => void;
  pinPending?: boolean;
  progress?: Map<string, LocalProgressView>;
}

export function AchievementList({
  achievements,
  pinnedSet,
  onTogglePin,
  pinPending,
  progress,
}: AchievementListProps) {
  return (
    <ul className="divide-y divide-line">
      {achievements.map((achievement) => (
        <AchievementRow
          key={achievement.apiName}
          achievement={achievement}
          pinned={pinnedSet?.has(achievement.apiName) ?? false}
          onTogglePin={onTogglePin}
          pinPending={pinPending}
          progress={progress?.get(achievement.apiName)}
        />
      ))}
    </ul>
  );
}
