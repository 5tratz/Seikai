import { Link } from "react-router-dom";

import { CompletionBar } from "../../components/CompletionBar";
import { formatPlaytime, formatPercent, formatRelative } from "../../lib/format";
import type { LibraryGame } from "../../types/steam";

export function GameCard({ game }: { game: LibraryGame }) {
  const hasAchievements = (game.achievementTotal ?? 0) > 0;

  return (
    <Link
      to={`/games/${game.appid}`}
      className="group flex flex-col rounded-[var(--radius-card)] border border-line bg-surface-1/70 p-3 transition-colors hover:border-line-strong hover:bg-surface-2/70"
    >
      <div className="flex min-w-0 items-center gap-3">
        {game.iconUrl ? (
          <img
            src={game.iconUrl}
            alt=""
            width={40}
            height={40}
            loading="lazy"
            className="size-10 shrink-0 rounded-md border border-line object-cover"
          />
        ) : (
          <div className="size-10 shrink-0 rounded-md border border-line bg-surface-3" />
        )}

        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium text-ink" title={game.name}>
            {game.name}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-ink-faint">
            {formatPlaytime(game.playtimeMinutes)} · {formatRelative(game.lastPlayedAt)}
          </p>
        </div>

        <span className="tabular shrink-0 text-[11px] text-ink-dim">
          {game.completionPercent === null ? "—" : formatPercent(game.completionPercent)}
        </span>
      </div>

      <div className="mt-3">
        <CompletionBar percent={game.completionPercent} />
      </div>

      <div className="mt-2 flex items-center justify-between text-[10px] text-ink-faint">
        {hasAchievements && game.achievementTotal !== null ? (
          <span className="tabular">
            {game.achievementUnlocked} / {game.achievementTotal} achievements
          </span>
        ) : game.completionPercent === null ? (
          <span>Completion not read yet</span>
        ) : (
          <span>No achievements</span>
        )}
        <span className="tabular text-ink-faint/70">{game.appid}</span>
      </div>
    </Link>
  );
}
