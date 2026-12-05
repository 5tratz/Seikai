import { getCurrentWindow } from "@tauri-apps/api/window";
import { Copy, Database, Minus, Search, Square, X } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";

import { useClock } from "../hooks/useClock";
import { useT } from "../i18n/useT";
import { cn } from "../lib/cn";
import { getDatabaseHealth, isTauriRuntime } from "../services/system";
import { findNavItem, sectionKey } from "./navigation";

/**
 * The application header is also the window title bar: the window has no native
 * decorations, so dragging, maximise and close live here. Branding stays in the
 * sidebar; this bar carries location, search, the local clock and window state.
 */
export function TopBar() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const t = useT();
  const clock = useClock();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [maximized, setMaximized] = useState(false);

  const section = findNavItem(pathname);
  const SectionIcon = section?.icon;

  const health = useQuery({
    queryKey: ["system", "database-health"],
    queryFn: getDatabaseHealth,
    refetchInterval: 60_000,
    staleTime: 30_000,
    retry: false,
  });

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

  useEffect(() => {
    if (!isTauriRuntime()) return;
    const window = getCurrentWindow();
    let unlisten: (() => void) | undefined;

    void window.isMaximized().then(setMaximized).catch(() => undefined);
    void window
      .onResized(() => {
        void window.isMaximized().then(setMaximized).catch(() => undefined);
      })
      .then((stop) => {
        unlisten = stop;
      })
      .catch(() => undefined);

    return () => unlisten?.();
  }, []);

  function withWindow(action: (window: ReturnType<typeof getCurrentWindow>) => Promise<unknown>) {
    if (!isTauriRuntime()) return;
    void action(getCurrentWindow());
  }

  function submit() {
    const text = query.trim();
    navigate(text ? `/library?q=${encodeURIComponent(text)}` : "/library");
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") submit();
    if (event.key === "Escape") {
      setQuery("");
      inputRef.current?.blur();
    }
  }

  const connected = health.isSuccess;
  const failed = health.isError;
  const time = clock.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

  return (
    <header className="relative z-10 flex h-14 shrink-0 items-center gap-4 border-b border-line bg-surface-0/75 pr-2 pl-4 backdrop-blur-xl">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/12 to-transparent"
      />

      {/* Location */}
      <div
        data-tauri-drag-region
        className="flex h-full shrink-0 items-center gap-2.5"
        onDoubleClick={() => withWindow((window) => window.toggleMaximize())}
      >
        {SectionIcon ? (
          <span className="flex size-7 items-center justify-center rounded-lg border border-line bg-surface-2/60 text-accent-bright">
            <SectionIcon className="size-3.5" aria-hidden="true" />
          </span>
        ) : null}
        <span className="text-[13px] font-medium tracking-tight text-ink">
          {t(sectionKey(pathname))}
        </span>
      </div>

      {/* Search */}
      <div className="relative hidden w-[min(340px,30vw)] shrink-0 sm:block">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-ink-faint"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={t("header.search")}
          aria-label={t("header.search")}
          className="h-8 w-full rounded-full border border-line bg-surface-1/70 pr-16 pl-9 text-[12px] text-ink transition-colors placeholder:text-ink-faint/70 hover:border-line-strong focus:border-accent/40 focus:bg-surface-1 focus:ring-2 focus:ring-accent/10 focus:outline-none"
        />
        <kbd className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded border border-line/80 bg-surface-0/60 px-1.5 py-0.5 text-[9px] tracking-wide text-ink-faint">
          {t("header.searchHint")}
        </kbd>
      </div>

      {/* Drag filler */}
      <div
        data-tauri-drag-region
        className="h-full min-w-6 flex-1"
        onDoubleClick={() => withWindow((window) => window.toggleMaximize())}
      />

      {/* Clock, status and window controls */}
      <div className="flex shrink-0 items-center gap-2">
        <span
          className="tabular hidden pr-1 text-[11px] font-medium text-ink-faint sm:block"
          title={clock.toLocaleDateString()}
        >
          {time}
        </span>

        <button
          type="button"
          onClick={() => navigate("/settings")}
          title={t("header.openSettings")}
          className={cn(
            "group flex items-center gap-2.5 rounded-xl border py-1.5 pr-2.5 pl-2 transition-colors",
            connected
              ? "border-verified/25 bg-verified/[0.06] hover:border-verified/40"
              : failed
                ? "border-danger/30 bg-danger/[0.08] hover:border-danger/50"
                : "border-line bg-surface-1/60",
          )}
        >
          <span className="relative flex size-6 items-center justify-center">
            <span
              aria-hidden="true"
              className={cn(
                "pulse-ring absolute size-3 rounded-full",
                connected ? "bg-verified/60" : failed ? "bg-danger/60" : "bg-ink-faint/30",
              )}
            />
            <span
              className={cn(
                "size-2 rounded-full",
                connected ? "bg-verified" : failed ? "bg-danger" : "bg-ink-faint",
              )}
            />
          </span>

          <span className="text-left leading-tight">
            <span className="block text-[10px] font-semibold tracking-wide text-ink">
              {t("header.localDatabase")}
            </span>
            <span
              className={cn(
                "block text-[9px]",
                connected ? "text-verified" : failed ? "text-danger" : "text-ink-faint",
              )}
            >
              {connected ? "Connected" : failed ? "Offline" : "Connecting"}
            </span>
          </span>

          <Database
            className={cn("size-4", connected ? "text-verified/70" : "text-ink-faint/70")}
            aria-hidden="true"
          />
        </button>

        {isTauriRuntime() ? (
          <>
            <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-line" />
            <div className="flex items-center">
              <WindowButton
                label={t("header.minimise")}
                onClick={() => withWindow((window) => window.minimize())}
              >
                <Minus className="size-3.5" aria-hidden="true" />
              </WindowButton>
              <WindowButton
                label={maximized ? t("header.restore") : t("header.maximise")}
                onClick={() => withWindow((window) => window.toggleMaximize())}
              >
                {maximized ? (
                  <Copy className="size-3" aria-hidden="true" />
                ) : (
                  <Square className="size-3" aria-hidden="true" />
                )}
              </WindowButton>
              <WindowButton
                label={t("header.close")}
                danger
                onClick={() => withWindow((window) => window.close())}
              >
                <X className="size-3.5" aria-hidden="true" />
              </WindowButton>
            </div>
          </>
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
  children: ReactNode;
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
        "flex h-8 w-10 items-center justify-center rounded-md text-ink-faint transition-colors",
        danger ? "hover:bg-danger/20 hover:text-danger" : "hover:bg-surface-2 hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}
