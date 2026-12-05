import { ExternalLink, LogOut, ShieldCheck } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { ErrorPanel } from "../../components/ErrorPanel";
import { Screen } from "../../components/Screen";
import { SafeImage } from "../../components/SafeImage";
import { Badge } from "../../components/ui/badge";
import { useAccount } from "../../hooks/useAccount";
import { formatDate, formatRelative } from "../../lib/format";
import { describeError } from "../../services/system";
import { openProfilePage, unlinkAccount } from "../../services/steam";
import { pushToast } from "../../stores/toasts";

export function ProfileScreen() {
  const account = useAccount();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);

  const unlink = useMutation({
    mutationFn: unlinkAccount,
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      pushToast({
        tone: "success",
        title: "Account disconnected",
        description: "The API key and all cached data were removed.",
      });
      navigate("/onboarding", { replace: true });
    },
  });

  const openProfile = useMutation({ mutationFn: openProfilePage });

  const profile = account.data?.account;

  if (!profile) {
    return (
      <Screen
        eyebrow="System"
        title="Steam Profile"
        description="No Steam account is linked to this installation."
      >
        <Badge tone="neutral">Not linked</Badge>
      </Screen>
    );
  }

  return (
    <Screen
      eyebrow="System"
      title="Steam Profile"
      description="The account Seikai is reading. The API key itself lives in Windows Credential Manager and can be revoked there at any time."
    >
      <div className="flex flex-wrap items-center gap-4 rounded-[var(--radius-card)] border border-line bg-surface-1/70 p-5">
        <SafeImage
          src={profile.avatarUrl}
          className="size-16 rounded-xl border border-line object-cover"
          fallbackClassName="rounded-xl"
        />

        <div className="min-w-0 flex-1">
          <p className="text-lg font-semibold text-ink">{profile.personaName}</p>
          <p className="mt-0.5 font-mono text-xs text-ink-dim">{profile.steamid64}</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <Badge tone={profile.visibility === "public" ? "verified" : "manual"}>
              {profile.visibility === "public" ? "Public profile" : `Visibility: ${profile.visibility}`}
            </Badge>
            <Badge tone="neutral">Linked {formatDate(profile.linkedAt)}</Badge>
            <Badge tone="neutral">Synced {formatRelative(profile.lastSyncedAt)}</Badge>
          </div>
        </div>

        {profile.profileUrl ? (
          <p className="w-full text-[11px] break-all text-ink-faint sm:w-auto">
            <span className="mr-1.5 text-ink-faint">Profile</span>
            <span className="font-mono">{profile.profileUrl}</span>
          </p>
        ) : null}
      </div>

      <div className="rounded-[var(--radius-card)] border border-line bg-surface-1/50 p-5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-4 text-verified" aria-hidden="true" />
          <p className="text-sm font-medium text-ink">Where your key lives</p>
        </div>
        <p className="mt-2 max-w-2xl text-xs leading-relaxed text-ink-dim">
          The Steam Web API key is stored by Windows Credential Manager under{" "}
          <span className="font-mono text-[11px]">app.seikai.companion</span>. It is never written to
          the local database, never logged, and never sent anywhere except Valve's API. Disconnecting
          removes it and deletes every cached achievement and playtime record for this account.
        </p>

        {unlink.error ? <ErrorPanel message={describeError(unlink.error)} /> : null}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openProfile.mutate()}
            disabled={openProfile.isPending || !profile.profileUrl}
            title={profile.profileUrl ?? undefined}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-3 py-1.5 text-xs text-ink transition-colors hover:bg-surface-2 disabled:opacity-40"
          >
            <ExternalLink className="size-3.5" aria-hidden="true" />
            Open in Steam
          </button>

          {confirming ? (
            <>
              <button
                type="button"
                onClick={() => unlink.mutate()}
                disabled={unlink.isPending}
                className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-1.5 text-xs text-danger transition-colors hover:bg-danger/20 disabled:opacity-60"
              >
                {unlink.isPending ? "Disconnecting..." : "Yes, disconnect and delete data"}
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="rounded-lg border border-line px-3 py-1.5 text-xs text-ink-dim hover:bg-surface-2"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-3 py-1.5 text-xs text-ink transition-colors hover:bg-surface-2"
            >
              <LogOut className="size-3.5" aria-hidden="true" />
              Disconnect account
            </button>
          )}
        </div>

        {openProfile.error ? (
          <div className="mt-3">
            <ErrorPanel message={describeError(openProfile.error)} />
          </div>
        ) : null}
      </div>
    </Screen>
  );
}
