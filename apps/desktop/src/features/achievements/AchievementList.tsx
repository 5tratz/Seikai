import { cn } from "../../lib/cn";
import { formatDate, RARITY_LABEL } from "../../lib/format";
import type { Achievement } from "../../types/steam";
import { ProvenanceBadge } from "../../components/ProvenanceBadge";
import { Badge } from "../../components/ui/badge";

export function AchievementRow({ achievement }: { achievement: Achievement }) {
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
      </div>

      <div className="shrink-0 text-right">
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
    </li>
  );
}

export function AchievementList({ achievements }: { achievements: Achievement[] }) {
  return (
    <ul className="divide-y divide-line">
      {achievements.map((achievement) => (
        <AchievementRow key={achievement.apiName} achievement={achievement} />
      ))}
    </ul>
  );
}
