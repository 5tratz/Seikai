import type { ComponentType, ReactNode, SVGProps } from "react";

export interface EmptyStateProps {
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
  title: string;
  description: string;
  children?: ReactNode;
}

export function EmptyState({ icon: Icon, title, description, children }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center rounded-[var(--radius-card)] border border-dashed border-line-strong bg-surface-1/40 px-8 py-14 text-center">
      {Icon ? <Icon className="mb-4 size-6 text-ink-faint" aria-hidden="true" /> : null}
      <h2 className="text-sm font-medium text-ink">{title}</h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-dim">{description}</p>
      {children ? <div className="mt-5">{children}</div> : null}
    </div>
  );
}
