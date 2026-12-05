import { cn } from "../lib/cn";

export interface CompletionBarProps {
  /** `null` means the total is unknown (the game's schema has not been read yet). */
  percent: number | null;
  className?: string;
}

export function CompletionBar({ percent, className }: CompletionBarProps) {
  const known = percent !== null;
  const value = Math.max(0, Math.min(100, percent ?? 0));

  return (
    <div
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-surface-3", className)}
      role="progressbar"
      aria-label="Achievement completion"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={known ? Math.round(value) : undefined}
      aria-valuetext={known ? `${Math.round(value)} percent` : "unknown"}
    >
      <div
        className={cn(
          "h-full rounded-full transition-[width] duration-300",
          known ? "bg-accent" : "bg-ink-faint/20",
        )}
        style={{ width: `${known ? value : 0}%` }}
      />
    </div>
  );
}
