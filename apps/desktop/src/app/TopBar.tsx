import { useLocation } from "react-router-dom";

import { Badge } from "../components/ui/badge";
import { sectionLabel } from "./navigation";

export function TopBar() {
  const { pathname } = useLocation();

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-line bg-surface-0/60 px-10 backdrop-blur">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="text-[11px] tracking-[0.16em] text-ink-faint uppercase">Seikai</span>
        <span aria-hidden="true" className="text-ink-faint/50">
          /
        </span>
        <span aria-current="page" className="truncate text-[13px] font-medium text-ink">
          {sectionLabel(pathname)}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Badge tone="neutral">Offline-first</Badge>
        <Badge tone="accent">M1 · foundation</Badge>
      </div>
    </header>
  );
}
