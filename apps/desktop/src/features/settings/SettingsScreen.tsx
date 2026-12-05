import { Check, KeyRound, Loader2, RefreshCw, Save } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listen } from "@tauri-apps/api/event";
import { useEffect, useState, type FormEvent } from "react";

import { ErrorPanel } from "../../components/ErrorPanel";
import { Badge } from "../../components/ui/badge";
import { Toggle } from "../../components/ui/toggle";
import { UPDATE_KEY } from "../../components/UpdateBanner";
import { Select } from "../../components/ui/select";
import { useAccount } from "../../hooks/useAccount";
import { LOCALES, type Locale } from "../../i18n";
import { useT } from "../../i18n/useT";
import { useLocaleStore } from "../../stores/locale";
import {
  useAppearanceStore,
  type AccentId,
  type ThemeId,
} from "../../stores/appearance";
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
import { getLogInfo, openLogFolder } from "../../services/diagnostics";
import { isTauriRuntime } from "../../services/system";
import { PROJECT } from "../../config/project";
import { pushToast } from "../../stores/toasts";
import {
  getOverlayPrefs,
  setOverlayOpacity,
  setOverlayShortcut,
  setOverlayVisible,
} from "../../services/overlay";
import { cn } from "../../lib/cn";

const SECTIONS = [
  { id: "appearance", label: "Appearance" },
  { id: "overlay", label: "Overlay" },
  { id: "connection", label: "Steam connection" },
  { id: "tracking", label: "Live tracking" },
  { id: "language", label: "Language" },
  { id: "updates", label: "Updates" },
  { id: "data", label: "Your data" },
  { id: "diagnostics", label: "Diagnostics" },
  { id: "runtime", label: "Local runtime" },
];

const THEMES: { id: ThemeId; label: string; hint: string; preview: string }[] = [
  {
    id: "midnight",
    label: "Midnight",
    hint: "Neutral charcoal, default",
    preview: "bg-gradient-to-br from-[#2b2b3a] via-[#1c1c26] to-[#121218]",
  },
  {
    id: "aurora",
    label: "Aurora",
    hint: "Cooler slate surfaces",
    preview: "bg-gradient-to-br from-[#20365a] via-[#16233a] to-[#0e1828]",
  },
  {
    id: "daylight",
    label: "Daylight",
    hint: "Light surfaces for bright rooms",
    preview: "bg-gradient-to-br from-[#ffffff] via-[#eef2f8] to-[#dbe2ee]",
  },
  {
    id: "amoled",
    label: "AMOLED",
    hint: "True black for late-night play",
    preview: "bg-gradient-to-br from-[#101014] via-[#050506] to-[#000000]",
  },
];

const ACCENTS: { id: AccentId; label: string; swatch: string }[] = [
  { id: "violet", label: "Violet", swatch: "#8b5cf6" },
  { id: "magenta", label: "Magenta", swatch: "#ec4899" },
  { id: "ocean", label: "Ocean", swatch: "#0ea5e9" },
  { id: "mint", label: "Mint", swatch: "#10b981" },
  { id: "ember", label: "Ember", swatch: "#f97316" },
  { id: "gold", label: "Gold", swatch: "#d4a017" },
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
      pushToast({
        tone: "success",
        title: "Steam API key updated",
        description: `${result.games} games re-imported.`,
      });
    },
    onError: (error) => {
      pushToast({
        tone: "error",
        title: "Could not save the key",
        description: describeError(error),
      });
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
    onSuccess: async (_data, enabled) => {
      await queryClient.invalidateQueries({ queryKey: ["autostart"] });
      pushToast({
        tone: "success",
        title: enabled ? "Seikai will start with Windows" : "Autostart disabled",
      });
    },
  });

  const openRelease = useMutation({
    mutationFn: (url: string) => openReleasePage(url),
  });

  const exportMutation = useMutation({
    mutationFn: exportData,
    onSuccess: (data) => {
      pushToast({
        tone: "success",
        title: "Export saved",
        description: `${data.games} games and ${data.achievements} achievements written to Documents\\Seikai.`,
      });
    },
    onError: (error) => {
      pushToast({
        tone: "error",
        title: "Export failed",
        description: describeError(error),
      });
    },
  });

  const reveal = useMutation({
    mutationFn: (path: string) => revealExport(path),
  });

  const logInfo = useQuery({ queryKey: ["log-info"], queryFn: getLogInfo, staleTime: 30_000 });

  const openLogs = useMutation({ mutationFn: openLogFolder });

  const theme = useAppearanceStore((state) => state.theme);
  const setTheme = useAppearanceStore((state) => state.setTheme);
  const accent = useAppearanceStore((state) => state.accent);
  const setAccent = useAppearanceStore((state) => state.setAccent);
  const density = useAppearanceStore((state) => state.density);
  const setDensity = useAppearanceStore((state) => state.setDensity);
  const glass = useAppearanceStore((state) => state.glass);
  const setGlass = useAppearanceStore((state) => state.setGlass);
  const backdrop = useAppearanceStore((state) => state.backdrop);
  const setBackdrop = useAppearanceStore((state) => state.setBackdrop);
  const reduceMotion = useAppearanceStore((state) => state.reduceMotion);
  const setReduceMotion = useAppearanceStore((state) => state.setReduceMotion);

  const overlayPrefs = useQuery({ queryKey: ["overlay-prefs"], queryFn: getOverlayPrefs });
  const [opacityDraft, setOpacityDraft] = useState(72);
  const [shortcutDraft, setShortcutDraft] = useState("");

  useEffect(() => {
    if (overlayPrefs.data) {
      setOpacityDraft(Math.round(overlayPrefs.data.opacity * 100));
    }
  }, [overlayPrefs.data]);

  // The hotkey can show or hide the overlay while Settings is open.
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

  const toggleOverlay = useMutation({
    mutationFn: (visible: boolean) => setOverlayVisible(visible),
    onSuccess: async (_data, visible) => {
      await queryClient.invalidateQueries({ queryKey: ["overlay-prefs"] });
      await queryClient.invalidateQueries({ queryKey: ["overlay"] });
      pushToast({ tone: "success", title: visible ? "Overlay shown" : "Overlay hidden" });
    },
  });

  const changeOpacity = useMutation({
    mutationFn: (opacity: number) => setOverlayOpacity(opacity),
    onSuccess: (data) => {
      queryClient.setQueryData(["overlay-prefs"], data);
      pushToast({
        tone: "success",
        title: `Overlay transparency set to ${Math.round(data.opacity * 100)}%`,
      });
    },
  });

  const changeShortcut = useMutation({
    mutationFn: (shortcut: string) => setOverlayShortcut(shortcut),
    onSuccess: (data) => {
      queryClient.setQueryData(["overlay-prefs"], data);
      setShortcutDraft("");
      pushToast({ tone: "success", title: `Overlay hotkey set to ${data.shortcut}` });
    },
    onError: (error) => {
      pushToast({
        tone: "error",
        title: "Could not set that hotkey",
        description: describeError(error),
      });
    },
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!apiKey.trim() || !identifier) return;
    setMessage(null);
    replaceKey.mutate();
  }

  /** Manual update check, with a toast that states the outcome. */
  async function runUpdateCheck() {
    const result = await update.refetch();
    const data = result.data;

    if (!data) {
      pushToast({
        tone: "error",
        title: "Could not check for updates",
        description: describeError(result.error),
      });
      return;
    }

    if (data.updateAvailable) {
      pushToast({
        tone: "info",
        title: `Seikai ${data.latestVersion} is available`,
        description: "Open the release page to download the new version.",
      });
      return;
    }

    switch (data.status) {
      case "no_release":
        pushToast({
          tone: "warning",
          title: "No published release found",
          description: data.message,
        });
        break;
      case "unreachable":
        pushToast({
          tone: "error",
          title: "Could not reach GitHub",
          description: data.message,
        });
        break;
      default:
        pushToast({
          tone: "success",
          title: `You are on the latest version (${data.currentVersion})`,
        });
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[190px_minmax(0,1fr)]">
      <nav aria-label="Settings sections" className="hidden lg:block">
        <ul className="sticky top-0 space-y-0.5 border-l border-line pt-1 pl-3">
          {SECTIONS.map((section) => {
            const isActive = active === section.id;
            return (
              <li key={section.id}>
                <button
                  type="button"
                  onClick={() => scrollTo(section.id)}
                  aria-current={isActive ? "true" : undefined}
                  className={cn(
                    "relative -ml-3 block w-full rounded-r-md border-l-2 py-1.5 pr-2 pl-3 text-left text-[12px] transition-colors",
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
        <header className="space-y-2">
          <p className="text-[11px] font-semibold tracking-[0.2em] text-accent uppercase">System</p>
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-ink">
            Settings
          </h1>
          <p className="max-w-3xl text-sm leading-relaxed text-ink-dim">
            Connection details, tracking behaviour and local data. Pick a section on the left to jump
            to it.
          </p>
        </header>

        <div className="space-y-4">
          <section
            id="appearance"
            className="scroll-mt-4 rounded-[var(--radius-card)] border border-line bg-surface-1/60 p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-medium text-ink">Appearance</h2>
              <span className="rounded-full border border-accent/30 bg-accent-soft px-2.5 py-0.5 text-[10px] text-accent-bright">
                Applies instantly
              </span>
            </div>
            <p className="mt-1.5 max-w-2xl text-[11px] leading-relaxed text-ink-dim">
              Themes, accent colour and surface effects. Stored locally with the rest of your
              preferences.
            </p>

            <p className="mt-4 text-[10px] font-semibold tracking-[0.14em] text-ink-faint uppercase">
              Theme
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
              {THEMES.map((option) => {
                const selected = theme === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => {
                      setTheme(option.id);
                      pushToast({ tone: "success", title: `Theme set to ${option.label}` });
                    }}
                    aria-pressed={selected}
                    className={cn(
                      "rounded-lg border p-2 text-left transition-colors",
                      selected
                        ? "border-accent/50 bg-accent-soft/30"
                        : "border-line hover:bg-surface-2/60",
                    )}
                  >
                    <div className={cn("h-14 rounded-md border border-line", option.preview)} />
                    <div className="mt-2 flex items-center gap-1.5">
                      <p className="text-[12px] font-medium text-ink">{option.label}</p>
                      {selected ? (
                        <Check className="size-3 text-accent-bright" aria-hidden="true" />
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-[10px] leading-relaxed text-ink-faint">
                      {option.hint}
                    </p>
                  </button>
                );
              })}
            </div>

            <p className="mt-5 text-[10px] font-semibold tracking-[0.14em] text-ink-faint uppercase">
              Accent colour
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {ACCENTS.map((option) => {
                const selected = accent === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => {
                      setAccent(option.id);
                      pushToast({ tone: "success", title: `Accent set to ${option.label}` });
                    }}
                    aria-pressed={selected}
                    className={cn(
                      "flex items-center gap-2 rounded-lg border px-3 py-2 text-[12px] transition-colors",
                      selected
                        ? "border-accent/50 bg-accent-soft/30 text-ink"
                        : "border-line text-ink-dim hover:bg-surface-2/60 hover:text-ink",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="size-3.5 rounded-full ring-2 ring-white/10"
                      style={{ backgroundColor: option.swatch }}
                    />
                    <span className="flex-1 text-left">{option.label}</span>
                    {selected ? (
                      <Check className="size-3.5 text-accent-bright" aria-hidden="true" />
                    ) : null}
                  </button>
                );
              })}
            </div>

            <p className="mt-5 text-[10px] font-semibold tracking-[0.14em] text-ink-faint uppercase">
              Interface
            </p>
            <div className="mt-1 divide-y divide-line">
              <div className="flex items-center justify-between gap-4 py-2.5">
                <div>
                  <p className="text-[13px] text-ink">Density</p>
                  <p className="mt-0.5 text-[11px] text-ink-faint">
                    Comfortable gives cards more breathing room.
                  </p>
                </div>
                <div className="flex shrink-0 rounded-lg border border-line p-0.5">
                  {(["comfortable", "compact"] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => {
                        setDensity(option);
                        pushToast({
                          tone: "success",
                          title: `Density set to ${option === "compact" ? "Compact" : "Comfortable"}`,
                        });
                      }}
                      aria-pressed={density === option}
                      className={cn(
                        "rounded-md px-2.5 py-1 text-[11px] capitalize transition-colors",
                        density === option
                          ? "bg-surface-3 text-ink"
                          : "text-ink-dim hover:text-ink",
                      )}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>

              <Toggle
                label="Glass surfaces"
                description="Frosted panels and translucent cards."
                checked={glass}
                onChange={setGlass}
              />

              <Toggle
                label="Background artwork"
                description="Show the atmospheric glow behind content."
                checked={backdrop}
                onChange={setBackdrop}
              />

              <Toggle
                label="Reduce motion"
                description="Tone down transitions and animations."
                checked={reduceMotion}
                onChange={setReduceMotion}
              />
            </div>
          </section>

          <section
            id="overlay"
            className="scroll-mt-4 rounded-[var(--radius-card)] border border-line bg-surface-1/60 p-5"
          >
            <h2 className="text-sm font-medium text-ink">Overlay</h2>
            <p className="mt-1.5 max-w-2xl text-[11px] leading-relaxed text-ink-dim">
              A compact panel over your game showing pinned achievements. Works over borderless or
              windowed games; exclusive fullscreen will cover it.
            </p>

            <div className="mt-3 divide-y divide-line">
              <Toggle
                label="Show overlay"
                description="Always on top and click-through, so it never blocks the game."
                checked={overlayPrefs.data?.visible ?? false}
                disabled={!overlayPrefs.data || toggleOverlay.isPending}
                onChange={(next) => toggleOverlay.mutate(next)}
              />

              <div className="py-3">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-[13px] text-ink">Transparency</p>
                    <p className="mt-0.5 text-[11px] text-ink-faint">
                      Lower values let more of the game show through.
                    </p>
                  </div>
                  <span className="tabular text-[11px] text-ink-dim">
                    {Math.round((opacityDraft / 100) * 100)}%
                  </span>
                </div>

                <input
                  type="range"
                  min={25}
                  max={95}
                  step={1}
                  value={opacityDraft}
                  aria-label="Overlay opacity"
                  onChange={(event) => setOpacityDraft(Number(event.target.value))}
                  onPointerUp={() => changeOpacity.mutate(opacityDraft / 100)}
                  onKeyUp={() => changeOpacity.mutate(opacityDraft / 100)}
                  className="mt-3 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-surface-3 accent-[var(--color-accent)]"
                />
              </div>

              <div className="flex flex-wrap items-end justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-[13px] text-ink">Toggle shortcut</p>
                  <p className="mt-0.5 text-[11px] text-ink-faint">
                    Global hotkey, for example Ctrl+Shift+O.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    value={shortcutDraft}
                    onChange={(event) => setShortcutDraft(event.target.value)}
                    placeholder={overlayPrefs.data?.shortcut ?? "Ctrl+Shift+O"}
                    aria-label="Overlay shortcut"
                    spellCheck={false}
                    className="h-8 w-[150px] rounded-lg border border-line bg-surface-1 px-3 font-mono text-[11px] text-ink placeholder:text-ink-faint/70 focus:border-accent/50 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => changeShortcut.mutate(shortcutDraft.trim())}
                    disabled={!shortcutDraft.trim() || changeShortcut.isPending}
                    className="h-8 rounded-lg border border-line-strong px-3 text-[11px] text-ink transition-colors hover:bg-surface-2 disabled:opacity-40"
                  >
                    Save
                  </button>
                </div>
              </div>
            </div>

            {changeShortcut.error ? (
              <div className="mt-2">
                <ErrorPanel message={describeError(changeShortcut.error)} />
              </div>
            ) : null}
          </section>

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
            Validated against the profile you linked:{" "}
            <span className="font-mono text-ink-dim">{identifier}</span>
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
          onChange={(next) => {
              updateTracking.mutate(() => setTrackingEnabled(next));
              pushToast({ tone: "success", title: `Tracking ${next ? "enabled" : "disabled"}` });
            }}
        />

        <Toggle
          label="Notify on unlock"
          description="A Windows notification when a new achievement is observed."
          checked={tracking.data?.notifyUnlocks ?? true}
          disabled={!tracking.data || updateTracking.isPending}
          onChange={(next) => {
              updateTracking.mutate(() => setNotifyUnlocks(next));
              pushToast({ tone: "success", title: `Unlock notifications ${next ? "on" : "off"}` });
            }}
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
            onChange={(next) => {
              setLocale(next as Locale);
              const label = LOCALES.find((option) => option.id === next)?.label ?? next;
              pushToast({ tone: "success", title: `Language set to ${label}` });
            }}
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
            onClick={() => void runUpdateCheck()}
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
            id="diagnostics"
            className="scroll-mt-4 rounded-[var(--radius-card)] border border-line bg-surface-1/60 p-5"
          >
            <h2 className="text-sm font-medium text-ink">Diagnostics</h2>
            <p className="mt-1.5 max-w-2xl text-[11px] leading-relaxed text-ink-dim">
              Native errors, crashes and frontend failures are written to a daily log file. Nothing
              is uploaded; the files stay on this machine unless you choose to share them.
            </p>

            <div className="mt-3 rounded-lg border border-line bg-surface-0/60 p-2.5">
              <p
                className="truncate font-mono text-[10px] text-ink-faint"
                title={logInfo.data?.directory}
              >
                {logInfo.data?.directory ?? "..."}
              </p>
              <p className="mt-1 text-[10px] text-ink-faint">
                {logInfo.data
                  ? `${logInfo.data.files.length} log file(s)`
                  : "No log files yet"}
              </p>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openLogs.mutate()}
                disabled={openLogs.isPending}
                className="rounded-lg border border-line-strong px-3 py-1.5 text-[11px] text-ink transition-colors hover:bg-surface-2 disabled:opacity-50"
              >
                Open log folder
              </button>
              <button
                type="button"
                onClick={() => openRelease.mutate(PROJECT.issuesUrl)}
                disabled={openRelease.isPending}
                className="rounded-lg border border-line px-3 py-1.5 text-[11px] text-ink-dim transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-50"
              >
                Report an issue
              </button>
            </div>
          </section>

          <div
            id="runtime"
            className="scroll-mt-4"
          >
            <SystemStatusCard />
          </div>
        </div>
      </div>
    </div>
  );
}
