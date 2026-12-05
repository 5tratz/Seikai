import { KeyRound, Loader2, RefreshCw, Save } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";

import { ErrorPanel } from "../../components/ErrorPanel";
import { Screen } from "../../components/Screen";
import { Badge } from "../../components/ui/badge";
import { Toggle } from "../../components/ui/toggle";
import { UPDATE_KEY } from "../../components/UpdateBanner";
import { Select } from "../../components/ui/select";
import { useAccount } from "../../hooks/useAccount";
import { LOCALES, type Locale } from "../../i18n";
import { useT } from "../../i18n/useT";
import { useLocaleStore } from "../../stores/locale";
import { SystemStatusCard } from "../dashboard/SystemStatusCard";
import { describeError, getAppInfo } from "../../services/system";
import { linkAccount, syncLibrary } from "../../services/steam";
import { getTrackingState, setNotifyUnlocks, setTrackingEnabled } from "../../services/app";
import {
  checkForUpdates,
  getAutostart,
  openReleasePage,
  setAutostart,
} from "../../services/update";
import { exportData, revealExport } from "../../services/data";
import { cn } from "../../lib/cn";

const SECTIONS = [
  { id: "connection", label: "Steam connection" },
  { id: "tracking", label: "Live tracking" },
  { id: "language", label: "Language" },
  { id: "updates", label: "Updates" },
  { id: "data", label: "Your data" },
  { id: "roadmap", label: "Still to come" },
  { id: "runtime", label: "Local runtime" },
];

export function SettingsScreen() {
  const account = useAccount();
  const queryClient = useQueryClient();
  const t = useT();
  const locale = useLocaleStore((state) => state.locale);
  const setLocale = useLocaleStore((state) => state.setLocale);
  const [apiKey, setApiKey] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [active, setActive] = useState<string>("connection");

  // Highlights the section currently in view; clicking one scrolls to it.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible?.target.id) {
          setActive(visible.target.id);
        }
      },
      { rootMargin: "-12% 0px -70% 0px", threshold: 0 },
    );

    for (const section of SECTIONS) {
      const element = document.getElementById(section.id);
      if (element) observer.observe(element);
    }

    return () => observer.disconnect();
  }, []);

  function scrollTo(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    setActive(id);
  }

  const profile = account.data?.account;
  const identifier = profile?.profileUrl ?? profile?.steamid64 ?? "";

  const replaceKey = useMutation({
    mutationFn: async () => {
      await linkAccount(apiKey, identifier);
      return syncLibrary();
    },
    onSuccess: async (result) => {
      setApiKey("");
      setMessage(`Steam accepted the new key and returned ${result.games} games.`);
      await queryClient.invalidateQueries();
    },
  });

  const tracking = useQuery({ queryKey: ["tracking", "state"], queryFn: getTrackingState });

  const updateTracking = useMutation({
    mutationFn: async (action: () => Promise<unknown>) => action(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["tracking"] });
    },
  });

  const appInfo = useQuery({ queryKey: ["system", "app-info"], queryFn: getAppInfo });

  const update = useQuery({
    queryKey: UPDATE_KEY,
    queryFn: checkForUpdates,
    staleTime: 60_000,
    retry: false,
  });

  const autostart = useQuery({ queryKey: ["autostart"], queryFn: getAutostart });

  const toggleAutostart = useMutation({
    mutationFn: (enabled: boolean) => setAutostart(enabled),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["autostart"] });
    },
  });

  const openRelease = useMutation({
    mutationFn: (url: string) => openReleasePage(url),
  });

  const exportMutation = useMutation({
    mutationFn: exportData,
  });

  const reveal = useMutation({
    mutationFn: (path: string) => revealExport(path),
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!apiKey.trim() || !identifier) return;
    setMessage(null);
    replaceKey.mutate();
  }

  return (
    <Screen
      eyebrow="System"
      title="Settings"
      description="Connection details, tracking behaviour and local data. Pick a section on the left to jump to it."
    >
      <div className="grid gap-8 lg:grid-cols-[190px_minmax(0,1fr)]">
        <nav aria-label="Settings sections" className="hidden lg:block">
          <ul className="sticky top-2 space-y-0.5 border-l border-line pl-3">
            {SECTIONS.map((section) => {
              const isActive = active === section.id;
              return (
                <li key={section.id}>
                  <button
                    type="button"
                    onClick={() => scrollTo(section.id)}
                    aria-current={isActive ? "true" : undefined}
                    className={cn(
                      "relative -ml-3 block w-full rounded-r-md border-l-2 py-1.5 pl-3 pr-2 text-left text-[12px] transition-colors",
                      isActive
                        ? "border-accent bg-accent-soft/40 font-medium text-ink"
                        : "border-transparent text-ink-dim hover:bg-surface-2/60 hover:text-ink",
                    )}
                  >
                    {section.label}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="min-w-0 space-y-4">
          <section
            id="connection"
            className="scroll-mt-4 rounded-[var(--radius-card)] border border-line bg-surface-1/60 p-5"
          >
            <div className="flex items-center gap-2">
              <KeyRound className="size-4 text-ink-faint" aria-hidden="true" />
              <h2 className="text-sm font-medium text-ink">Replace your Steam API key</h2>
            </div>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-ink-dim">
          Keys expire if you revoke them on Steam. Replacing it keeps your cached history and only
          updates the credential in Windows Credential Manager.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 flex flex-wrap items-end gap-2">
          <label className="min-w-[260px] flex-1">
            <span className="text-[11px] text-ink-faint">New API key</span>
            <input
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
              type="password"
              autoComplete="off"
              spellCheck={false}
              placeholder="32 characters"
              className="mt-1 w-full rounded-lg border border-line bg-surface-1 px-3 py-2 font-mono text-[12px] text-ink placeholder:text-ink-faint/70 focus:border-accent/60 focus:outline-none"
            />
          </label>
          <button
            type="submit"
            disabled={!apiKey.trim() || !identifier || replaceKey.isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-accent-bright disabled:cursor-not-allowed disabled:opacity-50"
          >
            {replaceKey.isPending ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : null}
            Save key
          </button>
        </form>

        {identifier ? (
          <p className="mt-2 text-[11px] text-ink-faint">
            Validated against <span className="font-mono">{identifier}</span>
          </p>
        ) : null}

        {message ? (
          <p className="mt-3 text-xs text-verified" role="status">
            {message}
          </p>
        ) : null}

        {replaceKey.error ? <ErrorPanel message={describeError(replaceKey.error)} /> : null}
      </section>

          <section
            id="tracking"
            className="scroll-mt-4 rounded-[var(--radius-card)] border border-line bg-surface-1/60 px-5 py-3"
          >
            <h2 className="pt-2 text-sm font-medium text-ink">Live tracking</h2>
        <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-ink-dim">
          Seikai watches which game Steam reports as running and refreshes unlock state on a slow
          cadence. Detection and cadence are explained on the Live Tracking screen.
        </p>

        <Toggle
          label="Track running games"
          description="Only reads the app id Steam publishes; never touches game memory."
          checked={tracking.data?.enabled ?? true}
          disabled={!tracking.data || updateTracking.isPending}
          onChange={(next) => updateTracking.mutate(() => setTrackingEnabled(next))}
        />

        <Toggle
          label="Notify on unlock"
          description="A Windows notification when a new achievement is observed."
          checked={tracking.data?.notifyUnlocks ?? true}
          disabled={!tracking.data || updateTracking.isPending}
          onChange={(next) => updateTracking.mutate(() => setNotifyUnlocks(next))}
        />
      </section>

          <section
            id="language"
            className="scroll-mt-4 rounded-[var(--radius-card)] border border-line bg-surface-1/60 p-5"
          >
            <h2 className="text-sm font-medium text-ink">{t("language.title")}</h2>
        <p className="mt-1.5 max-w-2xl text-[11px] leading-relaxed text-ink-dim">
          {t("language.description")}
        </p>
        <div className="mt-3">
          <Select
            value={locale}
            options={LOCALES.map((option) => ({ value: option.id, label: option.label }))}
            onChange={(next) => setLocale(next as Locale)}
            ariaLabel={t("language.label")}
            className="w-[220px]"
          />
        </div>
      </section>

          <section
            id="updates"
            className="scroll-mt-4 rounded-[var(--radius-card)] border border-line bg-surface-1/60 p-5"
          >
            <h2 className="text-sm font-medium text-ink">Updates</h2>
        <p className="mt-1.5 max-w-2xl text-[11px] leading-relaxed text-ink-dim">
          Seikai checks the project&apos;s GitHub releases shortly after launch and shows a reminder if
          a newer version exists. Nothing is downloaded or installed automatically.
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Badge tone="neutral">Version {appInfo.data?.version ?? "-"}</Badge>
          {update.data?.status === "ok" && !update.data.updateAvailable ? (
            <Badge tone="verified">Up to date</Badge>
          ) : null}
          {update.data?.updateAvailable ? (
            <Badge tone="accent">Version {update.data.latestVersion} available</Badge>
          ) : null}
        </div>

        <p className="mt-2 text-[11px] text-ink-dim">{update.data?.message ?? "Not checked yet."}</p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void update.refetch()}
            disabled={update.isFetching}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-3 py-1.5 text-[11px] text-ink transition-colors hover:bg-surface-2 disabled:opacity-50"
          >
            {update.isFetching ? (
              <Loader2 className="size-3 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="size-3" aria-hidden="true" />
            )}
            Check for updates
          </button>

          {update.data?.releaseUrl ? (
            <button
              type="button"
              onClick={() => {
                const url = update.data?.releaseUrl;
                if (url) openRelease.mutate(url);
              }}
              disabled={openRelease.isPending}
              className="rounded-lg border border-line px-3 py-1.5 text-[11px] text-ink-dim transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-50"
            >
              Open release page
            </button>
          ) : null}
        </div>

        {update.error ? <ErrorPanel message={describeError(update.error)} /> : null}

        <div className="mt-4 border-t border-line pt-2">
          <Toggle
            label="Start Seikai with Windows"
            description="Launches minimised to the tray when you sign in."
            checked={autostart.data ?? false}
            disabled={autostart.isPending || toggleAutostart.isPending}
            onChange={(next) => toggleAutostart.mutate(next)}
          />
        </div>
      </section>

          <section
            id="data"
            className="scroll-mt-4 rounded-[var(--radius-card)] border border-line bg-surface-1/60 p-5"
          >
            <h2 className="text-sm font-medium text-ink">Your data</h2>
        <p className="mt-1.5 max-w-2xl text-[11px] leading-relaxed text-ink-dim">
          Export everything Seikai stores about this account as JSON: library, playtime, achievement
          state, pinned goals, wishlist and session history. Useful as a backup, or to move to another
          machine.
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportMutation.mutate()}
            disabled={exportMutation.isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-accent-bright disabled:opacity-60"
          >
            {exportMutation.isPending ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="size-3.5" aria-hidden="true" />
            )}
            {exportMutation.isPending ? "Writing export..." : "Export my data"}
          </button>

          {exportMutation.data ? (
            <button
              type="button"
              onClick={() => reveal.mutate(exportMutation.data.path)}
              disabled={reveal.isPending}
              className="rounded-lg border border-line px-3 py-2 text-xs text-ink-dim transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-50"
            >
              Show file
            </button>
          ) : null}
        </div>

        {exportMutation.data ? (
          <div className="mt-3" role="status">
            <p className="text-[11px] text-verified">
              Exported {exportMutation.data.games} games and {exportMutation.data.achievements}{" "}
              achievements.
            </p>
            <p
              className="mt-1 truncate font-mono text-[10px] text-ink-faint"
              title={exportMutation.data.path}
            >
              {exportMutation.data.path}
            </p>
          </div>
        ) : null}

        {exportMutation.error ? (
          <div className="mt-3">
            <ErrorPanel message={describeError(exportMutation.error)} />
          </div>
        ) : null}
      </section>

          <section
            id="roadmap"
            className="scroll-mt-4 rounded-[var(--radius-card)] border border-line bg-surface-1/40 p-5"
          >
            <h2 className="text-sm font-medium text-ink">Still to come</h2>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-ink-dim">
              <li>Light theme and accessibility audit - M9</li>
              <li>Code signing and automatic install of updates - M10</li>
            </ul>
          </section>

          <div id="runtime" className="scroll-mt-4">
            <SystemStatusCard />
          </div>
        </div>
      </div>
    </Screen>
  );
}
