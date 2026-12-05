import { Construction } from "lucide-react";

import { Badge } from "./ui/badge";

export interface PlannedNoticeProps {
  /** Milestone that will build this surface, e.g. "M2". */
  milestone: string;
  detail: string;
}

/**
 * Explicit placeholder. Seikai never shows invented data as if it were real, so
 * an unbuilt surface says so in plain language.
 */
export function PlannedNotice({ milestone, detail }: PlannedNoticeProps) {
  return (
    <section
      aria-label="Planned work"
      className="rounded-[var(--radius-card)] border border-dashed border-line-strong bg-surface-1/40 p-6"
    >
      <div className="flex items-start gap-3">
        <Construction className="mt-0.5 size-4 shrink-0 text-ink-faint" aria-hidden="true" />
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-medium text-ink">Not built yet</p>
            <Badge tone="accent">Planned · {milestone}</Badge>
          </div>
          <p className="max-w-2xl text-sm leading-relaxed text-ink-dim">{detail}</p>
        </div>
      </div>
    </section>
  );
}
