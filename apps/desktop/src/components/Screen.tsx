import type { ReactNode } from "react";

export interface ScreenProps {
  eyebrow: string;
  title: string;
  description: string;
  children?: ReactNode;
}

/**
 * Every screen shares this header so typography and spacing stay consistent.
 * Screens own their body; nothing here implies data exists.
 */
export function Screen({ eyebrow, title, description, children }: ScreenProps) {
  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">
          {eyebrow}
        </p>
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-ink">{title}</h1>
        <p className="max-w-3xl text-sm leading-relaxed text-ink-dim">{description}</p>
      </header>
      {children}
    </div>
  );
}
