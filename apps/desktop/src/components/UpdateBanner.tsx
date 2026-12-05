import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Sparkles, X } from "lucide-react";
import { useState } from "react";

import { useT } from "../i18n/useT";
import { checkForUpdates, dismissUpdate, openReleasePage } from "../services/update";

export const UPDATE_KEY = ["update-check"] as const;

/**
 * Friendly reminder that a newer release exists. It never installs anything:
 * the button opens the release page in the user's browser.
 */
export function UpdateBanner() {
  const queryClient = useQueryClient();
  const t = useT();
  const [hiddenForSession, setHiddenForSession] = useState(false);

  const check = useQuery({
    queryKey: UPDATE_KEY,
    queryFn: checkForUpdates,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    retry: false,
  });

  const dismiss = useMutation({
    mutationFn: (version: string) => dismissUpdate(version),
    onSuccess: async () => {
      setHiddenForSession(true);
      await queryClient.invalidateQueries({ queryKey: UPDATE_KEY });
    },
  });

  const open = useMutation({
    mutationFn: (url: string) => openReleasePage(url),
  });

  const data = check.data;

  if (!data || !data.updateAvailable || data.dismissed || hiddenForSession) {
    return null;
  }

  const version = data.latestVersion ?? "";
  const url = data.releaseUrl;

  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-3 border-b border-accent/20 bg-accent-soft px-10 py-2.5"
    >
      <Sparkles className="size-4 shrink-0 text-accent-bright" aria-hidden="true" />

      <div className="min-w-0 flex-1">
        <p className="text-[13px] text-ink">
          <span className="font-medium">{t("update.available", { version })}</span>
          <span className="ml-2 text-[11px] text-ink-dim">
            {t("update.current", { version: data.currentVersion })}
          </span>
        </p>
        {data.notes ? (
          <p className="mt-0.5 line-clamp-1 text-[11px] text-ink-dim">{data.notes}</p>
        ) : null}
      </div>

      <button
        type="button"
        onClick={() => {
          if (url) open.mutate(url);
        }}
        disabled={!url || open.isPending}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-[11px] font-medium text-white transition-colors hover:bg-accent-bright disabled:opacity-50"
      >
        <Download className="size-3.5" aria-hidden="true" />
        {t("update.get", { version })}
      </button>

      <button
        type="button"
        onClick={() => dismiss.mutate(version)}
        disabled={dismiss.isPending}
        aria-label={t("update.dismiss")}
        className="shrink-0 rounded-lg p-1.5 text-ink-dim transition-colors hover:bg-surface-2 hover:text-ink"
      >
        <X className="size-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
