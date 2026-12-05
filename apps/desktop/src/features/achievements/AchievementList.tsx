import { Pin, PinOff, Trophy } from "lucide-react";

import { cn } from "../../lib/cn";
import { formatDateTime, RARITY_LABEL } from "../../lib/format";
import type { Achievement } from "../../types/steam";
import { CompletionBar } from "../../components/CompletionBar";
import { ProvenanceBadge } from "../../components/ProvenanceBadge";
import { SafeImage } from "../../components/SafeImage";
import { Badge } from "../../components/ui/badge";

/** A value read from a game's own save file. */
export interface LocalProgressView {
  current: number;
  target: number;
  unit: string | null;
}

/** Pill colours matching the rarity border on the icon. */
const RARITY_TONE: Record<string, string> = {
  ultra_rare: "border-[#f5c542]/45 bg-[#f5c542]/10 text-[#f0c74a]",
  very_rare: "border-[#c084fc]/45 bg-[#c084fc]/10 text-[#c084fc]",
  rare: "border-[#60a5fa]/45 bg-[#60a5fa]/10 text-[#60a5fa]",
  uncommon: "border-[#34d399]/45 bg-[#34d399]/10 text-[#34d399]",
  common: "border-line bg-surface-2/60 text-ink-faint",
};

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
  // If the preferred variant is missing, try the other one before giving up.
  const alternateIcon = locked
    ? (achievement.iconUrl ?? achievement.iconGrayUrl)
    : (achievement.iconGrayUrl ?? achievement.iconUrl);

  const rarityClass = `rarity-${achievement.rarity ?? "common"}`;
  const rarityTone = RARITY_TONE[achievement.rarity ?? "common"] ?? RARITY_TONE.common;

  return (
    <li className="flex gap-3 py-3">
      <SafeImage
        src={icon}
        fallbackSrc={alternateIcon === icon ? undefined : alternateIcon}
        className={cn(
          "size-12 shrink-0 rounded-lg border-2 object-cover transition-colors",
          rarityClass,
          locked && "grayscale",
        )}
        fallbackClassName={cn("rounded-lg", rarityClass)}
        fallbackContent={<Trophy className="size-5 text-ink-faint" aria-hidden="true" />}
      />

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
        <div className="hidden w-[190px] text-right sm:block">
          <div className="flex items-baseline justify-end gap-1.5">
            <span className="tabular text-[13px] font-semibold text-ink">
              {achievement.globalPercent === null
                ? "-"
                : `${achievement.globalPercent.toFixed(1)}%`}
            </span>

            {achievement.rarity ? (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-1.5 py-px text-[9px] leading-relaxed",
                  rarityTone,
                )}
              >
                <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                {RARITY_LABEL[achievement.rarity]}
              </span>
            ) : null}
          </div>

          <p className="mt-0.5 text-[9px] text-ink-faint">of players have this achievement</p>

          <p className="mt-1 text-[9.5px] text-ink-faint">
            {achievement.isUnlocked
              ? `Unlocked ${formatDateTime(achievement.unlockedAt)}`
              : "Locked"}
          </p>
        </div>

        {onTogglePin ? (
          <button
            type="button"
            onClick={() => onTogglePin(achievement.apiName)}
            disabled={pinPending}
            aria-pressed={pinned}
            aria-label={`${pinned ? "Unpin" : "Pin"} ${achievement.displayName || achievement.apiName}`}
            title={pinned ? "Remove from Achievement Hunting" : "Pin to Achievement Hunting"}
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
  const locked = achievements.filter((achievement) => !achievement.isUnlocked);
  const unlocked = achievements.filter((achievement) => achievement.isUnlocked);

  return (
    <div>
      {locked.length > 0 ? (
        <Group
          label="Locked Achievements"
          count={locked.length}
          tone="muted"
          achievements={locked}
          pinnedSet={pinnedSet}
          onTogglePin={onTogglePin}
          pinPending={pinPending}
          progress={progress}
        />
      ) : null}

      {unlocked.length > 0 ? (
        <Group
          label="Earned Achievements"
          count={unlocked.length}
          tone="verified"
          achievements={unlocked}
          pinnedSet={pinnedSet}
          onTogglePin={onTogglePin}
          pinPending={pinPending}
          progress={progress}
          separated={locked.length > 0}
        />
      ) : null}
    </div>
  );
}

interface GroupProps {
  label: string;
  count: number;
  tone: "muted" | "verified";
  achievements: Achievement[];
  pinnedSet?: Set<string>;
  onTogglePin?: (apiName: string) => void;
  pinPending?: boolean;
  progress?: Map<string, LocalProgressView>;
  separated?: boolean;
}

function Group({
  label,
  count,
  tone,
  achievements,
  pinnedSet,
  onTogglePin,
  pinPending,
  progress,
  separated = false,
}: GroupProps) {
  return (
    <section className={separated ? "mt-2 border-t border-line pt-1" : undefined}>
      <h3 className="flex items-center gap-2 py-2">
        <span
          aria-hidden="true"
          className={cn(
            "size-1.5 rounded-full",
            tone === "verified" ? "bg-verified" : "bg-ink-faint/50",
          )}
        />
        <span className="text-[10px] font-semibold tracking-[0.16em] text-ink-faint uppercase">
          {label}
        </span>
        <span className="tabular text-[10px] text-ink-faint/80">{count}</span>
      </h3>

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
    </section>
  );
}
