import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";

import { LogoMark } from "../../app/LogoMark";
import { CompletionBar } from "../../components/CompletionBar";
import { listPinned, getTrackingState } from "../../services/app";
import { formatPercent } from "../../lib/format";

/**
 * The compact overlay. Display-only: the window is click-through, so nothing here
 * is interactive by design.
 */
export function OverlayScreen() {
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

  const current = tracking.data?.current ?? null;
  const targets = (pinned.data ?? []).filter((item) => !item.isUnlocked).slice(0, 3);

  return (
    <div className="flex h-full w-full p-1">
      <div className="flex w-full flex-col rounded-xl border border-white/10 bg-[#0b0b12]/95 px-3 py-2.5 shadow-[0_8px_30px_rgba(0,0,0,0.5)] backdrop-blur">
        <div className="flex items-center gap-2">
          <LogoMark className="size-5 shrink-0" />
          <p className="min-w-0 flex-1 truncate text-[11px] font-medium text-ink">
            {current ? current.name : "Seikai"}
          </p>
          <span
            aria-hidden="true"
            className={
              current
                ? "size-1.5 rounded-full bg-verified"
                : "size-1.5 rounded-full bg-ink-faint/40"
            }
          />
        </div>

        {targets.length > 0 ? (
          <ul className="mt-2 space-y-1.5">
            {targets.map((item) => {
              const percent =
                item.manualCurrent !== null &&
                item.manualTarget !== null &&
                item.manualTarget > 0
                  ? Math.min(100, (item.manualCurrent / item.manualTarget) * 100)
                  : null;

              return (
                <li key={`${item.appid}-${item.apiName}`} className="flex items-center gap-2">
                  {item.iconGrayUrl || item.iconUrl ? (
                    <img
                      src={(item.iconGrayUrl ?? item.iconUrl) ?? undefined}
                      alt=""
                      width={18}
                      height={18}
                      className="size-[18px] shrink-0 rounded border border-line grayscale"
                    />
                  ) : (
                    <div className="size-[18px] shrink-0 rounded border border-line bg-surface-3" />
                  )}

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[10px] text-ink-dim">{item.displayName}</p>
                    {percent !== null ? (
                      <CompletionBar percent={percent} className="mt-0.5 h-1" />
                    ) : null}
                  </div>

                  <span className="tabular shrink-0 text-[9px] text-ink-faint">
                    {percent !== null
                      ? formatPercent(percent)
                      : item.globalPercent !== null
                        ? `${item.globalPercent.toFixed(1)}%`
                        : ""}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-2 text-[10px] leading-relaxed text-ink-faint">
            {current
              ? "No pinned achievements for this game."
              : "Start a Steam game — Seikai will follow it here."}
          </p>
        )}
      </div>
    </div>
  );
}
