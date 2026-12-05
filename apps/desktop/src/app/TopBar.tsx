import { getCurrentWindow } from "@tauri-apps/api/window";
import { Minus, Search, Square, X } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { isTauriRuntime } from "../services/system";
import { cn } from "../lib/cn";
import { LogoMark } from "./LogoMark";
import { sectionLabel } from "./navigation";

/**
 * The application header doubles as the window title bar: the window is
 * undecorated, so dragging, maximise and close live here.
 */
export function TopBar() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function submit() {
    const text = query.trim();
    navigate(text ? `/library?q=${encodeURIComponent(text)}` : "/library");
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      submit();
    }
    if (event.key === "Escape") {
      setQuery("");
      inputRef.current?.blur();
    }
  }

  function withWindow(action: (window: ReturnType<typeof getCurrentWindow>) => Promise<unknown>) {
    if (!isTauriRuntime()) return;
    void action(getCurrentWindow());
  }

  return (
    <header className="relative z-10 flex h-12 shrink-0 items-center gap-3 border-b border-line bg-surface-0/85 px-3 backdrop-blur">
      {/* Draggable brand block */}
      <div
        data-tauri-drag-region
        className="flex h-full shrink-0 items-center gap-2.5 pl-1 pr-2"
        onDoubleClick={() => withWindow((window) => window.toggleMaximize())}
      >
        <LogoMark className="size-6" />
        <span className="text-[12px] leading-none font-semibold tracking-[0.16em] text-ink">
          SEIKAI
        </span>
        <span aria-hidden="true" className="text-ink-faint/40">
          |
        </span>
        <span className="text-[11px] leading-none text-ink-dim">{sectionLabel(pathname)}</span>
      </div>

      {/* Search */}
      <div className="relative hidden w-[300px] shrink-0 md:block">
        <Search
          className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-ink-faint"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Search your library"
          aria-label="Search your library"
          className="w-full rounded-md border border-line bg-surface-1/80 py-1.5 pr-12 pl-8 text-[12px] text-ink placeholder:text-ink-faint/70 focus:border-accent/50 focus:outline-none"
        />
        <kbd className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded border border-line px-1 py-0.5 text-[9px] text-ink-faint">
          Ctrl K
        </kbd>
      </div>

      {/* Drag filler */}
      <div
        data-tauri-drag-region
        className="h-full min-w-6 flex-1"
        onDoubleClick={() => withWindow((window) => window.toggleMaximize())}
      />

      <div className="flex shrink-0 items-center gap-2">
        <span className="flex items-center gap-1.5 rounded-md border border-line bg-surface-1/70 px-2 py-1">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-verified" />
          <span className="text-[10px] leading-none text-ink-dim">Local database</span>
        </span>

        {isTauriRuntime() ? (
          <div className="ml-1 flex items-center">
            <WindowButton
              label="Minimise"
              onClick={() => withWindow((window) => window.minimize())}
            >
              <Minus className="size-3.5" aria-hidden="true" />
            </WindowButton>
            <WindowButton
              label="Maximise"
              onClick={() => withWindow((window) => window.toggleMaximize())}
            >
              <Square className="size-3" aria-hidden="true" />
            </WindowButton>
            <WindowButton
              label="Close"
              danger
              onClick={() => withWindow((window) => window.close())}
            >
              <X className="size-3.5" aria-hidden="true" />
            </WindowButton>
          </div>
        ) : null}
      </div>
    </header>
  );
}

function WindowButton({
  children,
  label,
  onClick,
  danger,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "flex size-8 items-center justify-center rounded-md text-ink-faint transition-colors",
        danger ? "hover:bg-danger/20 hover:text-danger" : "hover:bg-surface-2 hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}
