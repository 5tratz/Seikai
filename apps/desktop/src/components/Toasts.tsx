import { AlertTriangle, CheckCircle2, Info, Sparkles, X } from "lucide-react";

import { cn } from "../lib/cn";
import { useToastStore, type ToastTone } from "../stores/toasts";

const TONE_STYLES: Record<ToastTone, { border: string; icon: string; Icon: typeof Info }> = {
  success: { border: "border-verified/30", icon: "text-verified", Icon: CheckCircle2 },
  info: { border: "border-accent/30", icon: "text-accent-bright", Icon: Sparkles },
  warning: { border: "border-manual/30", icon: "text-manual", Icon: AlertTriangle },
  error: { border: "border-danger/30", icon: "text-danger", Icon: AlertTriangle },
};

/** Transient messages, bottom right, above everything else. */
export function Toasts() {
  const toasts = useToastStore((state) => state.toasts);
  const beginDismiss = useToastStore((state) => state.beginDismiss);

  if (toasts.length === 0) {
    return null;
  }

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-20 z-[60] flex w-[330px] flex-col gap-2"
    >
      {toasts.map((toast) => {
        const tone = TONE_STYLES[toast.tone];
        const Icon = tone.Icon;

        return (
          <div
            key={toast.id}
            role="status"
            className={cn(
              "pointer-events-auto flex items-start gap-2.5 rounded-xl border bg-surface-1/95 p-3 shadow-[0_16px_40px_rgba(0,0,0,0.5)] backdrop-blur will-change-transform",
              toast.leaving ? "toast-out" : "toast-in",
              tone.border,
            )}
          >
            <Icon className={cn("mt-0.5 size-4 shrink-0", tone.icon)} aria-hidden="true" />

            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-medium text-ink">{toast.title}</p>
              {toast.description ? (
                <p className="mt-1 text-[11px] leading-relaxed text-ink-dim">{toast.description}</p>
              ) : null}
            </div>

            <button
              type="button"
              onClick={() => beginDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-1 text-ink-faint transition-colors hover:bg-surface-2 hover:text-ink"
            >
              <X className="size-3" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
