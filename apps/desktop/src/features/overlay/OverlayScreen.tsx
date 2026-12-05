import { useQuery, useQueryClient } from "@tanstack/react-query";
import { listen } from "@tauri-apps/api/event";
import { useEffect } from "react";

import { LogoMark } from "../../app/LogoMark";
import { SafeImage } from "../../components/SafeImage";
import { getTrackingState, listPinned } from "../../services/app";
import { getOverlayPrefs } from "../../services/overlay";
import { isTauriRuntime } from "../../services/system";

/**
 * The compact overlay. Display-only: the window is click-through, so nothing here
 * is interactive by design. It uses white-alpha styling rather than theme tokens
 * because it sits on top of a game, not inside the app shell.
 */
export function OverlayScreen() {
  const queryClient = useQueryClient();

  const prefs = useQuery({ queryKey: ["overlay-prefs"], queryFn: getOverlayPrefs });

  const tracking = useQuery({
    queryKey: ["tracking", "state"],
    queryFn: getTrackingState,
    refetchInterval: 10_000,
  });

  const pinned = useQuery({
    queryKey: ["pinned"],
    queryFn: listPinned,
    refetchInterval: 15_000,
  });

  // The overlay is transparent; the app's global body background would hide that.
  useEffect(() => {
    const previous = document.body.style.background;
    document.body.style.background = "transparent";
    return () => {
      document.body.style.background = previous;
    };
  }, []);

  useEffect(() => {
    if (!isTauriRuntime()) return;

    let unlisten: (() => void) | undefined;
    void listen("overlay://prefs", () => {
      void queryClient.invalidateQueries({ queryKey: ["overlay-prefs"] });
    }).then((stop) => {
      unlisten = stop;
    });

    return () => unlisten?.();
  }, [queryClient]);

  const opacity = prefs.data?.opacity ?? 0.72;
  const shortcut = prefs.data?.shortcut ?? "Ctrl+Shift+O";

  const current = tracking.data?.current ?? null;
  const allPinned = pinned.data ?? [];
  const targets = allPinned.filter((item) => !item.isUnlocked).slice(0, 6);

  return (
    <div className="flex h-full w-full p-1.5">
      <div
        className="flex w-full flex-col overflow-hidden rounded-2xl border border-white/10 shadow-[0_18px_46px_rgba(0,0,0,0.65)]"
        style={{ backgroundColor: `rgba(10, 10, 16, ${opacity})` }}
      >
        <header className="flex items-center gap-2 px-3 pt-2.5 pb-2">
          <LogoMark className="size-5 shrink-0" />
          <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-white/90">
            {current ? current.name : "Seikai"}
          </span>
          <span className="tabular text-[9px] text-white/40">
            {targets.length}/{allPinned.length}
          </span>
          <span
            aria-hidden="true"
            className={
              current
                ? "size-1.5 rounded-full bg-verified shadow-[0_0_6px_rgba(52,211,153,0.8)]"
                : "size-1.5 rounded-full bg-white/25"
            }
          />
        </header>

        <div className="mx-3 h-px bg-white/[0.07]" />

        {targets.length > 0 ? (
          <ul className="flex-1 space-y-0.5 px-2 py-1.5">
            {targets.map((item) => {
              const percent =
                item.manualCurrent !== null && item.manualTarget !== null && item.manualTarget > 0
                  ? Math.min(100, (item.manualCurrent / item.manualTarget) * 100)
                  : null;

              return (
                <li key={`${item.appid}-${item.apiName}`} className="flex items-center gap-2 px-1 py-1">
                  <SafeImage
                    src={item.iconGrayUrl ?? item.iconUrl}
                    className="size-5 shrink-0 rounded-[5px] border border-white/10 grayscale"
                    fallbackClassName="rounded-[5px] border-white/10"
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <p className="min-w-0 flex-1 truncate text-[10.5px] text-white/85">
                        {item.displayName}
                      </p>
                      <span className="tabular shrink-0 text-[9px] text-white/35">
                        {percent !== null
                          ? `${Math.round(percent)}%`
                          : item.globalPercent !== null
                            ? `${item.globalPercent.toFixed(1)}%`
                            : ""}
                      </span>
                    </div>

                    {percent !== null ? (
                      <div className="mt-1 h-[3px] overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-accent-bright"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="flex flex-1 items-center px-3 py-3">
            <p className="text-[10px] leading-relaxed text-white/40">
              {current
                ? "No pinned achievements for this game."
                : "Start a Steam game and Seikai will follow it here."}
            </p>
          </div>
        )}

        <footer className="flex items-center justify-between px-3 pb-2 text-[8.5px] text-white/30">
          <span>{shortcut} to hide</span>
          <span>Seikai</span>
        </footer>
      </div>
    </div>
  );
}
