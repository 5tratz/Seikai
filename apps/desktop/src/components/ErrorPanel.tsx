import { AlertTriangle } from "lucide-react";

export interface ErrorPanelProps {
  message: string;
  hint?: string;
  onRetry?: () => void;
}

export function ErrorPanel({ message, hint, onRetry }: ErrorPanelProps) {
  return (
    <div
      role="alert"
      className="rounded-[var(--radius-card)] border border-danger/30 bg-danger/10 px-4 py-3.5"
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-relaxed text-danger">{message}</p>
          {hint ? <p className="mt-1 text-xs leading-relaxed text-ink-dim">{hint}</p> : null}
          {onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className="mt-2.5 rounded-md border border-line-strong px-2.5 py-1 text-xs text-ink transition-colors hover:bg-surface-2"
            >
              Try again
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
